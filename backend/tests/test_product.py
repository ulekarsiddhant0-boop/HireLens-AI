from datetime import date, datetime, timedelta
from secrets import token_hex
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from hirelens.auth import Actor
from hirelens.candidate import Feedback, InterviewSession
from hirelens.config import get_settings
from hirelens.db import Base, get_db
from hirelens.events import AnalyticsEvent, record_event
from hirelens.main import create_app
from hirelens.product import (
    Event,
    ExperimentAssignment,
    ExperimentObservation,
    build_analytics,
    categorize_feedback,
    purge_participation,
    rice_score,
    summarize_experiment_metric,
    variant_for,
)
from hirelens.quality_routes import QualityRun
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

API = "/api/product"


@pytest.fixture
def product_client(monkeypatch):
    token = token_hex(24)
    monkeypatch.setenv("HIRELENS_CANDIDATE_TOKEN", token)
    monkeypatch.setenv("HIRELENS_DEMO_ENABLED", "true")
    get_settings.cache_clear()

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)

    def test_db():
        with Session(engine) as database:
            yield database

    app = create_app()
    app.dependency_overrides[get_db] = test_db
    try:
        with TestClient(app) as client:
            yield client, engine, token
    finally:
        engine.dispose()
        get_settings.cache_clear()


def test_analytics_uses_session_level_pairs_and_latest_observations():
    start = date(2026, 6, 1)
    at = datetime(2026, 6, 1, 12)

    def occurrence(minutes, kind, session=None, actor="one", **payload):
        return Event(actor, kind, at + timedelta(minutes=minutes), session, payload)

    values = [
        occurrence(0, "onboarding_completed"),
        occurrence(1, "interview_started", "first"),
        occurrence(2, "evaluation_succeeded", "first", latency_ms=120, cost=0.03),
        occurrence(3, "question_answered", "first"),
        occurrence(4, "interview_completed", "first"),
        occurrence(5, "feedback_rated", "first", actionable=False, rating=2),
        occurrence(6, "feedback_rated", "first", actionable=True, rating=5),
        occurrence(7, "interview_started", "second"),
        occurrence(8, "repeat_session_started", "second"),
        occurrence(9, "evaluation_failed", "second"),
        occurrence(10, "roadmap_generated", task_count=3),
        occurrence(11, "roadmap_task_completed", "first", task_id="task-one"),
        occurrence(12, "roadmap_task_completed", "first", task_id="task-one"),
        occurrence(13, "roadmap_task_completed", "first", task_id="task-two"),
        occurrence(14, "roadmap_task_reopened", "first", task_id="task-two"),
        occurrence(15, "onboarding_completed", actor="two"),
        occurrence(16, "feedback_rated", "second", actor="two", actionable=True, rating=3),
    ]
    result = build_analytics(values, start, start, "live")
    metrics = {row["key"]: row["value"] for row in result["metrics"]}
    assert metrics == {
        "north_star": 1,
        "activation": 50.0,
        "completion": 50.0,
        "helpfulness": 100.0,
        "repeat_usage": 100.0,
        "roadmap_completion": 33.3,
        "evaluation_success": 50.0,
        "latency": 120.0,
        "satisfaction": 4.0,
        "cost_per_completed": 0.03,
    }
    assert [step["count"] for step in result["funnel"]] == [2, 1, 1, 1]
    assert result["event_counts"]["feedback_rated"] == 3
    assert result["cohorts"] == []
    assert (
        build_analytics(values, start + timedelta(days=1), start + timedelta(days=1), "live")["metrics"][0][
            "value"
        ]
        == 1
    )


def test_rice_and_experimental_result_denominators():
    assert rice_score(200, 2, 75, 3) == 100
    assert rice_score(0, 2, 75, 3) == 0
    assert rice_score(200, 2, 75, 0) is None
    assert rice_score(200, None, 75, 3) is None
    assert rice_score(float("nan"), 2, 75, 3) is None
    assert variant_for("experiment", "visitor-a") == variant_for("experiment", "visitor-a")
    assert {variant_for("experiment", str(index)) for index in range(20)} == {"control", "treatment"}
    summary = summarize_experiment_metric(
        "actionable", {"a": "control", "b": "control", "c": "treatment"}, {"a": False, "c": True}
    )
    assert summary["variants"][0]["observed"] == 1
    assert summary["variants"][0]["assigned"] == 2
    assert summary["difference_percentage_points"] == 100
    assert "exploratory" in summary["interpretation"]


def test_research_evidence_to_prioritization_and_report(product_client):
    client, _, _ = product_client
    assert client.get(f"{API}/research").json()["studies"] == []
    sample = client.get(f"{API}/research?scope=demo").json()
    assert sample["scope_label"] == "Synthetic demonstration data"
    assert sample["participants"] == []

    study_response = client.post(
        f"{API}/research/studies",
        json={
            "title": "Study",
            "objective": "Explore rubric trust",
            "method": "survey",
            "questions": ["Was the score useful?"],
        },
    )
    assert study_response.status_code == 201
    study = study_response.json()
    no_consent = {"study_id": study["id"], "code": "respondent-1", "consent": False}
    assert (
        client.post(f"{API}/research/participants", json={**no_consent, "notes": "Consent check"}).status_code
        == 422
    )
    participant = client.post(f"{API}/research/participants", json=no_consent).json()
    assert (
        client.post(
            f"{API}/research/studies/{study['id']}/responses",
            json={"participant_id": participant["id"], "responses": ["Example observation"]},
        ).status_code
        == 422
    )

    consenting = client.post(
        f"{API}/research/participants",
        json={"study_id": study["id"], "code": "respondent-2", "consent": True},
    ).json()
    questionnaire = client.post(
        f"{API}/research/studies/{study['id']}/responses",
        json={"participant_id": consenting["id"], "responses": ["Example observation"]},
    )
    assert questionnaire.status_code == 201
    insight_response = client.post(
        f"{API}/research/insights",
        json={
            "study_id": study["id"],
            "participant_id": consenting["id"],
            "title": "Evidence clarity",
            "observation": "This test observation calls for visible evidence.",
            "category": "evaluation",
            "evidence_url": "https://example.com/research/source",
        },
    )
    assert insight_response.status_code == 201
    insight = insight_response.json()
    proposal = {
        "title": "Show evidence",
        "user_problem": "Hard to locate the rubric's evidence",
        "reach": 120,
        "impact": 2,
        "confidence": 70,
        "effort": 4,
        "evidence": [{"kind": "research", "id": insight["id"]}],
        "horizon": "now",
    }
    result = client.post(f"{API}/roadmap", json=proposal)
    assert result.status_code == 201
    item = result.json()
    assert item["rice_score"] == 42
    assert item["evidence"] == proposal["evidence"]
    feature = f"{API}/roadmap/{item['id']}"
    assert client.patch(feature, json={"dependencies": [item["id"]]}).status_code == 422
    assert (
        client.patch(feature, json={"decision": "Prototype first", "status": "planned"}).json()["history"][
            -1
        ]["changes"]["decision"]
        == "Prototype first"
    )
    spec = client.put(
        f"{feature}/specification",
        json={
            "title": "Evidence excerpts",
            "user_problem": proposal["user_problem"],
            "evidence": [f"research:{insight['id']}"],
            "requirements": ["Quote answer excerpts"],
        },
    )
    assert spec.status_code == 200
    assert "Quote answer excerpts" in client.get(f"{feature}/specification/export").text
    report = client.get(f"{API}/reports?kind=weekly").json()
    assert any(
        entry["evidence_id"] == f"research:{insight['id']}"
        for section in report["sections"]
        for entry in section["entries"]
    )
    csv = client.get(f"{API}/reports/export?kind=weekly&format=csv")
    assert csv.status_code == 200
    assert csv.headers["content-type"].startswith("text/csv")
    assert client.delete(f"{API}/research/participants/{consenting['id']}").status_code == 204
    recorded = client.get(f"{API}/research").json()
    assert recorded["insights"] == []
    assert recorded["survey_responses"] == []


def test_access_isolation_feedback_redaction_and_demo_exports(product_client):
    client, engine, candidate_token = product_client
    visitor = str(uuid4())
    headers = {"X-HireLens-Visitor": visitor}
    actor = Actor(id=f"demo-{visitor}", role="operator", workspace="demo")
    with Session(engine) as db:
        session = InterviewSession(
            actor_id=actor.id,
            role="Product Manager",
            category="product_thinking",
            difficulty="beginner",
            status="completed",
            provider="mock",
            length=1,
        )
        db.add(session)
        db.flush()
        db.add(
            Feedback(session_id=session.id, rating=5, actionable=True, comment="The rubric evidence helped.")
        )
        record_event(db, actor, "feedback_rated", session.id, {"rating": 5, "actionable": True})
        db.commit()
        feedback_id = f"session:{session.id}"
        assert db.scalar(select(AnalyticsEvent)).payload == {"rating": 5, "actionable": True}
    restricted = client.get(f"{API}/analytics", headers={"Authorization": f"Bearer {candidate_token}"})
    assert restricted.status_code == 403
    assert client.get(f"{API}/analytics").json()["events_total"] == 0
    assert client.get(f"{API}/analytics", headers=headers).json()["events_total"] == 1
    assert client.get(f"{API}/analytics?scope=demo", headers=headers).json()["events_total"] > 1
    assert client.get(f"{API}/feedback").json()["items"] == []
    assert client.get(f"{API}/feedback", headers=headers).json()["items"][0]["category"] == "evaluation"
    updated = client.patch(
        f"{API}/feedback/{feedback_id}", headers=headers, json={"category": "clarity", "status": "reviewed"}
    )
    assert updated.status_code == 200
    evidence = client.get(f"{API}/feedback", headers=headers).json()["themes"][0]["evidence_ids"]
    assert evidence == [feedback_id]
    markdown = client.get(f"{API}/roadmap/sample-feature-3/specification/export?scope=demo")
    assert "Synthetic demonstration specification" in markdown.text
    assert client.get(f"{API}/analytics?from_date=2026-02-01&to_date=2025-02-01").status_code == 422
    suggestions = categorize_feedback("The keyboard navigation and contrast need attention.")
    assert suggestions["category"] == "accessibility"
    assert suggestions["source"].startswith("The keyboard")


def test_experiment_assignment_observation_and_purge(product_client):
    client, engine, _ = product_client
    created = client.post(
        f"{API}/experiments",
        json={
            "name": "Short feedback",
            "control": "Standard",
            "treatment": "Concise",
            "primary_metric": "actionable",
            "status": "running",
        },
    )
    assert created.status_code == 201
    url = f"{API}/experiments/{created.json()['id']}"
    assert (
        client.put(f"{url}/observations", json={"metric": "actionable", "observed": True}).status_code == 409
    )
    assignment = client.post(f"{url}/assignment").json()
    assert client.post(f"{url}/assignment").json() == assignment
    request = {"metric": "actionable", "observed": True}
    assert client.put(f"{url}/observations", json=request).status_code == 200
    assert client.put(f"{url}/observations", json=request).status_code == 200
    assert client.put(f"{url}/observations", json={**request, "observed": False}).status_code == 409
    results = client.get(f"{url}/results").json()
    assert results["experiment"]["sample_size"] == 1
    assert sum(arm["observed"] for arm in results["metrics"][0]["variants"]) == 1
    sandbox_visitor = {"X-HireLens-Visitor": str(uuid4())}
    assert client.post(f"{url}/assignment", headers=sandbox_visitor).status_code == 404
    with Session(engine) as db:
        purge_participation(db, "demo-local")
        db.commit()
        assert db.scalar(select(ExperimentAssignment)) is None
        assert db.scalar(select(ExperimentObservation)) is None


def test_offline_run_evidence_references_original_cases(product_client):
    client, engine, _ = product_client
    with Session(engine) as db:
        db.add(
            QualityRun(
                id="controlled-example",
                kind="benchmark",
                provider="mock",
                owner_id="demo-local",
                payload={
                    "model": "test-mock",
                    "config": {"split": "development"},
                    "comparisons": [
                        {
                            "prompt_id": "v1",
                            "metrics": {"mae": 8},
                            "rows": [{"case_id": "dev-example"}],
                        }
                    ],
                },
            )
        )
        db.commit()
    created = client.post(
        f"{API}/experiments",
        json={
            "name": "Offline evaluation",
            "kind": "offline_prompt",
            "benchmark_run_ids": ["controlled-example"],
        },
    )
    assert created.status_code == 201
    result = client.get(f"{API}/experiments/{created.json()['id']}/results").json()
    assert result["benchmark_runs"][0]["provider"] == "mock"
    assert result["experiment"]["sample_size"] == 1
    assert (
        client.post(
            f"{API}/roadmap",
            json={
                "title": "Address benchmark case",
                "user_problem": "Score calibration",
                "evidence": [{"kind": "benchmark", "id": "controlled-example:absent"}],
            },
        ).status_code
        == 422
    )
    assert "Deterministic mock" in client.get(f"{API}/reports/export?kind=quality").text
