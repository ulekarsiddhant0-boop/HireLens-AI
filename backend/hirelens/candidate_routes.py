from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from .auth import Actor, get_actor
from .candidate import (
    CandidateAnswer,
    Feedback,
    InterviewQuestion,
    InterviewSession,
    LearningTask,
    build_overview,
    regenerate_tasks,
    session_data,
    task_data,
)
from .config import get_settings
from .db import get_db, utcnow
from .events import AnalyticsEvent, record_event
from .product import purge_participation
from .quality import EvaluationError, QuestionContext
from .quality_routes import evaluate_for_candidate
from .questions import BANK, CATEGORIES, DIFFICULTIES, ROLES, choose_questions, diversify

router = APIRouter(prefix="/candidate", tags=["candidate"])


class RequestData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class SessionInput(RequestData):
    role: str = Field(min_length=2, max_length=80)
    category: str = Field(max_length=40)
    difficulty: str = Field(max_length=20)
    length: int = Field(default=3, ge=1, le=6)
    provider: Literal["mock", "gemini"] = "mock"
    provider_consent: bool = False


class AnswerInput(RequestData):
    question_id: str = Field(min_length=1, max_length=36)
    answer: str = Field(min_length=1, max_length=8000)


class FeedbackInput(RequestData):
    rating: int = Field(ge=1, le=5)
    actionable: bool
    comment: str = Field(default="", max_length=1200)


class TaskInput(RequestData):
    complete: bool


def owned_session(session_id: str, actor: Actor, db: Session) -> InterviewSession:
    result = db.scalar(
        select(InterviewSession)
        .where(InterviewSession.id == session_id, InterviewSession.actor_id == actor.id)
        .execution_options(populate_existing=True)
    )
    if result is None:
        raise HTTPException(404, "Practice session was not found.")
    return result


def sessions_for(actor: Actor, db: Session) -> list[InterviewSession]:
    return list(
        db.scalars(
            select(InterviewSession)
            .where(InterviewSession.actor_id == actor.id)
            .order_by(InterviewSession.created_at.desc(), InterviewSession.id.desc())
        )
    )


def tasks_for(actor: Actor, db: Session) -> list[LearningTask]:
    return list(
        db.scalars(
            select(LearningTask)
            .where(LearningTask.actor_id == actor.id)
            .order_by(LearningTask.created_at, LearningTask.title)
        )
    )


@router.get("/options")
def options():
    return {
        "roles": ROLES,
        "categories": CATEGORIES,
        "difficulties": [level.title() for level in DIFFICULTIES],
    }


@router.post("/onboarding", status_code=204)
def onboarding(actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    exists = db.scalar(
        select(AnalyticsEvent.id)
        .where(
            AnalyticsEvent.actor_id == actor.id,
            AnalyticsEvent.event_type == "onboarding_completed",
        )
        .limit(1)
    )
    if not exists:
        record_event(db, actor, "onboarding_completed")
        db.commit()
    return Response(status_code=204)


@router.get("/sessions")
def list_sessions(actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    return [session_data(item) for item in sessions_for(actor, db)]


@router.post("/sessions", status_code=201)
def create_session(form: SessionInput, actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    category = next((item for item in CATEGORIES if item.casefold() == form.category.casefold()), None)
    difficulty = form.difficulty.lower()
    if category is None or difficulty not in DIFFICULTIES:
        raise HTTPException(422, "Choose an interview category and difficulty from the available options.")
    if form.provider == "gemini":
        if not form.provider_consent:
            raise HTTPException(422, "Confirm that your written answers may be sent to Gemini.")
        token = get_settings().gemini_api_key
        if not token or not token.get_secret_value():
            raise HTTPException(503, "Live AI is unavailable. Select the offline provider to continue.")
    role = next((item for item in ROLES if item.casefold() == form.role.casefold()), form.role)
    seen = set(
        db.scalars(
            select(InterviewQuestion.topic_key)
            .join(InterviewSession)
            .where(InterviewSession.actor_id == actor.id)
            .order_by(InterviewSession.created_at.desc(), InterviewQuestion.position.desc())
            .limit(12)
        )
    )
    repeat = bool(seen)
    session = InterviewSession(
        actor_id=actor.id,
        role=role,
        category=category,
        difficulty=difficulty,
        provider=form.provider,
        length=form.length,
        questions=[
            InterviewQuestion(
                position=index,
                topic_key=question.key,
                text=diversify(question, role, difficulty),
                skills=[question.skill],
                concepts=list(question.concepts),
                mistakes=list(question.mistakes),
                reference=question.reference,
            )
            for index, question in enumerate(
                choose_questions(role, category, difficulty, form.length, seen), 1
            )
        ],
    )
    db.add(session)
    db.flush()
    record_event(
        db, actor, "interview_started", session.id, {"category": category, "provider": form.provider}
    )
    if repeat:
        record_event(db, actor, "repeat_session_started", session.id)
    db.commit()
    return session_data(session)


@router.get("/sessions/{session_id}")
def get_session(session_id: str, actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    return session_data(owned_session(session_id, actor, db))


def transition(session_id: str, previous: str, status: str, actor: Actor, db: Session) -> dict:
    session = owned_session(session_id, actor, db)
    if session.status == status:
        return session_data(session)
    if session.status != previous:
        raise HTTPException(409, "That action is unavailable for the current session status.")
    session.status = status
    event_type = "interview_abandoned" if status == "abandoned" else "interview_resumed"
    record_event(db, actor, event_type, session_id)
    try:
        db.commit()
    except StaleDataError as error:
        db.rollback()
        raise HTTPException(409, "The session changed. Refresh and try again.") from error
    return session_data(session)


@router.post("/sessions/{session_id}/abandon")
def abandon(session_id: str, actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    return transition(session_id, "in_progress", "abandoned", actor, db)


@router.post("/sessions/{session_id}/resume")
def resume(session_id: str, actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    return transition(session_id, "abandoned", "in_progress", actor, db)


@router.post("/sessions/{session_id}/answers")
def submit(
    session_id: str, form: AnswerInput, actor: Actor = Depends(get_actor), db: Session = Depends(get_db)
):
    session = owned_session(session_id, actor, db)
    selected = next((item for item in session.questions if item.id == form.question_id), None)
    if selected is None:
        raise HTTPException(404, "Question was not found in this session.")
    if selected.answer:
        if selected.answer.text == form.answer:
            return session_data(session)
        raise HTTPException(409, "An answer has already been saved for this question.")
    pending = next((item for item in session.questions if item.answer is None), None)
    if session.status != "in_progress" or pending != selected:
        raise HTTPException(409, "Resume the session and answer the current question.")
    context = QuestionContext(
        question=selected.text,
        role=session.role,
        difficulty=session.difficulty,
        expected_concepts=selected.concepts,
        expected_mistakes=selected.mistakes,
        reference_answer=selected.reference,
    )
    provider, revision = session.provider, session.revision
    record_event(db, actor, "evaluation_requested", session_id, {"provider": provider})
    db.commit()
    try:
        result = evaluate_for_candidate(
            db,
            context,
            form.answer,
            provider,
            workspace_key=actor.id if actor.workspace == "demo" else "live",
        )
    except EvaluationError as error:
        db.rollback()
        if db.get(InterviewSession, session_id) is not None:
            record_event(
                db, actor, "evaluation_failed", session_id, {"reason": error.kind, "provider": provider}
            )
            db.commit()
        raise HTTPException(
            502, "Evaluation is temporarily unavailable. Your answer can be retried."
        ) from error

    session = owned_session(session_id, actor, db)
    if session.revision != revision:
        current = next(item for item in session.questions if item.id == form.question_id)
        if current.answer and current.answer.text == form.answer:
            return session_data(session)
        raise HTTPException(409, "The session changed while evaluation was running. Refresh to continue.")
    selected = next(item for item in session.questions if item.id == form.question_id)
    session.revision += 1
    try:
        db.flush()
        selected.answer = CandidateAnswer(text=form.answer, evaluation=result.model_dump(mode="json"))
        record_event(db, actor, "question_answered", session_id, {"position": selected.position})
        record_event(
            db,
            actor,
            "evaluation_succeeded",
            session_id,
            {
                "latency_ms": result.latency_ms,
                "cost": result.estimated_cost_usd,
                "provider": result.provider,
            },
        )
        if selected.position == session.length:
            session.status = "completed"
            session.completed_at = utcnow()
            record_event(db, actor, "interview_completed", session_id)
        elif result.overall_score < 65 and not selected.topic_key.startswith("followup:"):
            missing = [concept for concept in selected.concepts if concept in result.missing_concepts]
            if missing:
                upcoming = session.questions[selected.position]
                upcoming.topic_key = f"followup:{selected.topic_key}"
                upcoming.text = (
                    f"In a concrete example about {selected.skills[0].lower()}, "
                    f"how would you apply {missing[0]} and verify the result?"
                )
                upcoming.skills = selected.skills.copy()
                upcoming.concepts = [missing[0]]
                upcoming.mistakes = selected.mistakes.copy()
                upcoming.reference = selected.reference
        db.commit()
    except (StaleDataError, IntegrityError) as error:
        db.rollback()
        raise HTTPException(409, "Another request changed the session. Refresh and try again.") from error
    return session_data(session)


@router.post("/sessions/{session_id}/questions/{question_id}/view", status_code=204)
def view_feedback(
    session_id: str,
    question_id: str,
    actor: Actor = Depends(get_actor),
    db: Session = Depends(get_db),
):
    session = owned_session(session_id, actor, db)
    question = next((item for item in session.questions if item.id == question_id and item.answer), None)
    if question is None:
        raise HTTPException(404, "Saved evaluation was not found.")
    if question.answer.viewed_at is None:
        question.answer.viewed_at = utcnow()
        record_event(db, actor, "feedback_viewed", session_id, {"position": question.position})
        db.commit()
    return Response(status_code=204)


@router.post("/sessions/{session_id}/feedback")
def rate_feedback(
    session_id: str,
    form: FeedbackInput,
    actor: Actor = Depends(get_actor),
    db: Session = Depends(get_db),
):
    if owned_session(session_id, actor, db).status != "completed":
        raise HTTPException(409, "Complete the practice session before rating its feedback.")
    feedback = db.get(Feedback, session_id)
    if feedback is not None:
        if (feedback.rating, feedback.actionable, feedback.comment) == (
            form.rating,
            form.actionable,
            form.comment,
        ):
            return {"rating": feedback.rating, "actionable": feedback.actionable}
        feedback.rating, feedback.actionable, feedback.comment, feedback.created_at = (
            form.rating,
            form.actionable,
            form.comment,
            utcnow(),
        )
    else:
        db.add(
            Feedback(
                session_id=session_id, rating=form.rating, actionable=form.actionable, comment=form.comment
            )
        )
    record_event(
        db, actor, "feedback_rated", session_id, {"rating": form.rating, "actionable": form.actionable}
    )
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Feedback was updated by another request. Try again.") from error
    return {"rating": form.rating, "actionable": form.actionable}


def sample_overview() -> dict:
    now = utcnow()
    sessions = []
    samples = (
        (2, 82, "holdout", "Compare on the same inputs, keep a held-out split, and repeat the run."),
        (5, 74, "activation", "Measure a first session within a time window for each cohort."),
        (8, 70, "feature", "Run interviews and review behavior before testing a prototype."),
        (12, 65, "retrieval", "Use relevant documents for grounding and include citations."),
        (16, 57, "conversion", "Check whether conversion rate changed across segments."),
        (20, 51, "calibration", "Show uncertainty and check the evidence for the score."),
    )
    for index, (days, practice_score, key, answer) in enumerate(samples):
        question = next(item for item in BANK if item.key == key)
        date = now - timedelta(days=days)
        prefix = f"sample-{index}"
        sessions.append(
            InterviewSession(
                id=prefix,
                role="AI Product Manager",
                category=question.category,
                difficulty="intermediate",
                status="completed",
                provider="mock",
                length=1,
                created_at=date,
                completed_at=date,
                questions=[
                    InterviewQuestion(
                        id=f"{prefix}-question",
                        position=1,
                        skills=[question.skill],
                        text=question.question,
                        answer=CandidateAnswer(
                            text=answer, evaluation={"overall_score": practice_score, "evidence": [answer]}
                        ),
                    )
                ],
            )
        )
    data = build_overview(sessions, [LearningTask(completed=index < 2) for index in range(5)])
    data["scope"] = "demo"
    data["recent_sessions"] = [
        {**item, "questions": [{**question, "answer": None} for question in item["questions"]]}
        for item in data["recent_sessions"]
    ]
    return data


@router.get("/overview")
def overview(
    scope: Literal["live", "demo"] = "live",
    role: str | None = None,
    actor: Actor = Depends(get_actor),
    db: Session = Depends(get_db),
):
    if scope == "demo":
        return sample_overview()
    return build_overview(sessions_for(actor, db), tasks_for(actor, db), role)


@router.get("/roadmap")
def get_roadmap(actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    return [task_data(task) for task in tasks_for(actor, db)]


@router.post("/roadmap")
def make_roadmap(actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    sessions = sessions_for(actor, db)
    if not any(item.status == "completed" for item in sessions):
        raise HTTPException(409, "Complete a practice session to generate a learning roadmap.")
    tasks = tasks_for(actor, db)
    count = regenerate_tasks(db, actor.id, sessions, tasks)
    record_event(
        db, actor, "roadmap_generated", metadata={"task_count": len(tasks) + count, "created": count}
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return get_roadmap(actor, db)


@router.patch("/roadmap/{task_id}")
def complete_task(
    task_id: str, form: TaskInput, actor: Actor = Depends(get_actor), db: Session = Depends(get_db)
):
    task = db.scalar(
        select(LearningTask).where(LearningTask.id == task_id, LearningTask.actor_id == actor.id)
    )
    if task is None:
        raise HTTPException(404, "Learning task was not found.")
    if task.completed != form.complete:
        task.completed = form.complete
        event_type = "roadmap_task_completed" if form.complete else "roadmap_task_reopened"
        record_event(db, actor, event_type, task.source_session_id, {"task_id": task.id})
        db.commit()
    return task_data(task)


@router.delete("/data", status_code=204)
def delete_data(actor: Actor = Depends(get_actor), db: Session = Depends(get_db)):
    purge_participation(db, actor.id)
    db.execute(delete(LearningTask).where(LearningTask.actor_id == actor.id))
    db.execute(delete(InterviewSession).where(InterviewSession.actor_id == actor.id))
    db.execute(delete(AnalyticsEvent).where(AnalyticsEvent.actor_id == actor.id))
    db.commit()
    return Response(status_code=204)
