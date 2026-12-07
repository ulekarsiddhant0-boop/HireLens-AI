from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from hirelens.candidate import CandidateAnswer, Feedback, InterviewQuestion, InterviewSession, LearningTask
from hirelens.config import get_settings
from hirelens.db import engine_for
from hirelens.events import AnalyticsEvent
from hirelens.main import create_app
from sqlalchemy import func, select
from sqlalchemy.orm import Session

VALID = {
    "role": "Backend Engineer",
    "category": "Technical Knowledge",
    "difficulty": "Beginner",
    "provider": "mock",
    "length": 1,
}


@pytest.fixture
def configured_db(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path.as_posix()}/test.db"
    monkeypatch.setenv("HIRELENS_DATABASE_URL", url)
    monkeypatch.setenv("HIRELENS_DEMO_ENABLED", "true")
    monkeypatch.setenv("HIRELENS_REQUESTS_PER_MINUTE", "1000")
    monkeypatch.delenv("HIRELENS_GEMINI_API_KEY", raising=False)
    get_settings.cache_clear()
    command.upgrade(Config("alembic.ini"), "head")
    yield url
    engine_for(url).dispose()
    get_settings.cache_clear()


@pytest.fixture
def client(configured_db):
    with TestClient(create_app(), headers={"X-HireLens-Visitor": str(uuid4())}) as http:
        yield http


def test_complete_session_evaluation_feedback_roadmap_and_delete(client, configured_db):
    assert client.post("/api/candidate/onboarding").status_code == 204
    created = client.post("/api/candidate/sessions", json=VALID)
    assert created.status_code == 201, created.text
    session = created.json()
    path = f"/api/candidate/sessions/{session['id']}"
    question = session["questions"][0]
    body = {"question_id": question["id"], "answer": "Use expiration to bound the lifetime of records."}

    assert client.post(f"{path}/abandon").json()["status"] == "abandoned"
    assert client.post(f"{path}/answers", json=body).status_code == 409
    assert client.post(f"{path}/resume").json()["status"] == "in_progress"
    evaluated = client.post(f"{path}/answers", json=body)
    assert evaluated.status_code == 200, evaluated.text
    result = evaluated.json()["questions"][0]["answer"]["evaluation"]
    assert evaluated.json()["status"] == "completed"
    assert len(result["dimensions"]) == 6
    assert result["provider"] == "mock"
    assert all(quote in body["answer"] for quote in result["evidence"])
    assert client.post(f"{path}/answers", json=body).json()["score"] == result["overall_score"]
    assert client.post(f"{path}/questions/{question['id']}/view").status_code == 204
    assert client.post(f"{path}/feedback", json={"rating": 5, "actionable": True}).status_code == 200
    saved = client.post("/api/candidate/roadmap")
    assert saved.status_code == 200, saved.text
    task = saved.json()[0]
    assert task["source_question_id"] == question["id"]
    assert client.patch(f"/api/candidate/roadmap/{task['id']}", json={"complete": True}).json()["completed"]
    assert client.post("/api/candidate/roadmap").json() == client.get("/api/candidate/roadmap").json()

    overview = client.get("/api/candidate/overview").json()
    assert (overview["sessions_completed"], overview["average_score"]) == (1, result["overall_score"])
    assert overview["roadmap"]["completed"] == 1
    assert client.get("/api/candidate/overview?scope=demo").json()["scope"] == "demo"
    assert client.get("/api/candidate/overview").json()["sessions_completed"] == 1
    with Session(engine_for(configured_db)) as db:
        events = list(db.scalars(select(AnalyticsEvent.event_type)))
        assert events.count("evaluation_succeeded") == 1
        assert {"onboarding_completed", "feedback_rated", "roadmap_task_completed"} <= set(events)
        assert all(
            body["answer"] not in str(payload) for payload in db.scalars(select(AnalyticsEvent.payload))
        )
    assert client.delete("/api/candidate/data").status_code == 204
    assert client.get(path).status_code == 404
    with Session(engine_for(configured_db)) as db:
        for model in (
            InterviewSession,
            InterviewQuestion,
            CandidateAnswer,
            Feedback,
            LearningTask,
            AnalyticsEvent,
        ):
            assert db.scalar(select(func.count()).select_from(model)) == 0


def test_question_order_followup_validation_and_visitor_isolation(client):
    session = client.post("/api/candidate/sessions", json={**VALID, "length": 2}).json()
    path = f"/api/candidate/sessions/{session['id']}"
    first, second = session["questions"]
    assert (
        client.post(f"{path}/answers", json={"question_id": second["id"], "answer": "Short"}).status_code
        == 409
    )
    assert client.get(path, headers={"X-HireLens-Visitor": str(uuid4())}).status_code == 404
    invalid = client.post(
        f"{path}/answers", json={"question_id": first["id"], "answer": " ", "private": "marker"}
    )
    assert invalid.status_code == 422 and "marker" not in invalid.text
    assert client.post(f"{path}/answers", content=b"x" * (257 * 1024)).status_code == 413
    updated = client.post(
        f"{path}/answers", json={"question_id": first["id"], "answer": "I am unsure."}
    ).json()
    assert updated["status"] == "in_progress"
    assert updated["questions"][1]["text"] != second["text"]
    assert client.post("/api/candidate/sessions", json={**VALID, "provider": "gemini"}).status_code == 422
    assert (
        client.post(
            "/api/candidate/sessions",
            json={**VALID, "provider": "gemini", "provider_consent": True},
        ).status_code
        == 503
    )


def test_hosted_workspace_requires_operator_for_product(configured_db, monkeypatch):
    monkeypatch.setenv("HIRELENS_DEMO_ENABLED", "false")
    monkeypatch.setenv("HIRELENS_CANDIDATE_TOKEN", "c" * 30)
    monkeypatch.setenv("HIRELENS_ADMIN_TOKEN", "a" * 30)
    get_settings.cache_clear()
    with TestClient(create_app()) as client:
        assert client.get("/api/candidate/overview").status_code == 401
        candidate = {"Authorization": "Bearer " + "c" * 30}
        operator = {"Authorization": "Bearer " + "a" * 30}
        assert client.get("/api/candidate/overview", headers=candidate).status_code == 200
        assert client.get("/api/product/analytics", headers=candidate).status_code == 403
        assert client.get("/api/quality/prompts", headers=candidate).status_code == 403
        assert client.get("/api/product/analytics", headers=operator).status_code == 200


def test_rate_limit_and_host_validation(configured_db, monkeypatch):
    monkeypatch.setenv("HIRELENS_REQUESTS_PER_MINUTE", "10")
    get_settings.cache_clear()
    with TestClient(create_app()) as client:
        assert client.get("/api/config", headers={"Host": "unknown.example"}).status_code == 400
        for _ in range(9):
            assert client.get("/api/config").status_code == 200
        blocked = client.get("/api/config")
        assert blocked.status_code == 429
        assert "Retry-After" in blocked.headers
