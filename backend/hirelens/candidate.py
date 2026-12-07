from collections import defaultdict
from datetime import datetime
from statistics import mean
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, Session, mapped_column, relationship

from .db import Base, utc_string, utcnow
from .questions import BANK, skill_taxonomy


def new_id() -> str:
    return str(uuid4())


class InterviewSession(Base):
    __tablename__ = "interview_sessions"
    __table_args__ = (
        CheckConstraint("length BETWEEN 1 AND 6", name="ck_interview_length"),
        CheckConstraint("status IN ('in_progress', 'abandoned', 'completed')", name="ck_interview_status"),
        Index("ix_interview_owner_created", "actor_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    actor_id: Mapped[str] = mapped_column(String(48), nullable=False)
    role: Mapped[str] = mapped_column(String(80))
    category: Mapped[str] = mapped_column(String(40))
    difficulty: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="in_progress")
    provider: Mapped[str] = mapped_column(String(10))
    length: Mapped[int] = mapped_column(Integer)
    revision: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime)
    questions: Mapped[list["InterviewQuestion"]] = relationship(
        cascade="all, delete-orphan",
        order_by="InterviewQuestion.position",
        lazy="selectin",
    )
    __mapper_args__ = {"version_id_col": revision}


class InterviewQuestion(Base):
    __tablename__ = "interview_questions"
    __table_args__ = (UniqueConstraint("session_id", "position", name="uq_question_session_position"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    session_id: Mapped[str] = mapped_column(ForeignKey("interview_sessions.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(Integer)
    topic_key: Mapped[str] = mapped_column(String(60))
    text: Mapped[str] = mapped_column(Text)
    skills: Mapped[list[str]] = mapped_column(JSON)
    concepts: Mapped[list[str]] = mapped_column(JSON)
    mistakes: Mapped[list[str]] = mapped_column(JSON)
    reference: Mapped[str] = mapped_column(Text)
    answer: Mapped["CandidateAnswer | None"] = relationship(
        cascade="all, delete-orphan",
        lazy="selectin",
        uselist=False,
    )


class CandidateAnswer(Base):
    __tablename__ = "candidate_answers"

    question_id: Mapped[str] = mapped_column(
        ForeignKey("interview_questions.id", ondelete="CASCADE"),
        primary_key=True,
    )
    text: Mapped[str] = mapped_column(Text)
    evaluation: Mapped[dict[str, Any]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    viewed_at: Mapped[datetime | None] = mapped_column(DateTime)


class Feedback(Base):
    __tablename__ = "candidate_feedback"
    __table_args__ = (CheckConstraint("rating BETWEEN 1 AND 5", name="ck_candidate_feedback_rating"),)

    session_id: Mapped[str] = mapped_column(
        ForeignKey("interview_sessions.id", ondelete="CASCADE"), primary_key=True
    )
    rating: Mapped[int] = mapped_column(Integer)
    actionable: Mapped[bool] = mapped_column(Boolean)
    comment: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class LearningTask(Base):
    __tablename__ = "learning_tasks"
    __table_args__ = (UniqueConstraint("actor_id", "topic_key", name="uq_learning_actor_topic"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    actor_id: Mapped[str] = mapped_column(String(48), index=True)
    topic_key: Mapped[str] = mapped_column(String(128))
    title: Mapped[str] = mapped_column(String(200))
    topic: Mapped[str] = mapped_column(String(160))
    activity: Mapped[str] = mapped_column(Text)
    minutes: Mapped[int] = mapped_column(Integer)
    checkpoint: Mapped[str] = mapped_column(Text)
    assessment: Mapped[str] = mapped_column(Text)
    source_session_id: Mapped[str] = mapped_column(ForeignKey("interview_sessions.id", ondelete="CASCADE"))
    source_question_id: Mapped[str] = mapped_column(ForeignKey("interview_questions.id", ondelete="CASCADE"))
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


def score(session: InterviewSession) -> float | None:
    scores = [
        question.answer.evaluation["overall_score"] for question in session.questions if question.answer
    ]
    return round(mean(scores), 1) if scores else None


def session_data(session: InterviewSession) -> dict:
    return {
        "id": session.id,
        "role": session.role,
        "category": session.category,
        "difficulty": session.difficulty,
        "status": session.status,
        "provider": session.provider,
        "length": session.length,
        "created_at": utc_string(session.created_at),
        "completed_at": utc_string(session.completed_at),
        "score": score(session),
        "questions": [
            {
                "id": question.id,
                "text": question.text,
                "skills": question.skills,
                "position": question.position,
                "answer": (
                    {"text": question.answer.text, "evaluation": question.answer.evaluation}
                    if question.answer
                    else None
                ),
            }
            for question in session.questions
        ],
    }


def task_data(task: LearningTask) -> dict:
    return {
        field: getattr(task, field)
        for field in (
            "id",
            "title",
            "topic",
            "activity",
            "minutes",
            "checkpoint",
            "assessment",
            "source_session_id",
            "source_question_id",
            "completed",
        )
    }


def build_overview(
    sessions: list[InterviewSession], tasks: list[LearningTask], role: str | None = None
) -> dict:
    completed = [item for item in sessions if item.status == "completed"]
    latest = completed[0] if completed else None
    target_role = role or (latest.role if latest else None)
    relevant = [session for session in completed if not target_role or session.role == target_role]
    observations = defaultdict(list)
    for session in reversed(relevant):
        for question in session.questions:
            if not question.answer:
                continue
            result = question.answer.evaluation
            for skill in question.skills:
                observations[skill].append(
                    {
                        "score": result["overall_score"],
                        "date": utc_string(session.completed_at),
                        "evidence": [
                            {"session_id": session.id, "question_id": question.id, "quote": quote}
                            for quote in result["evidence"]
                        ],
                    }
                )
    taxonomy = skill_taxonomy(target_role) if target_role else []
    taxonomy = list(dict.fromkeys([*taxonomy, *observations.keys()]))
    skills = []
    for name in taxonomy:
        records = observations[name]
        skills.append(
            {
                "name": name,
                "score": round(mean(item["score"] for item in records), 1) if records else None,
                "observations": len(records),
                "evidence": [quote for item in records[-4:] for quote in item["evidence"]],
                "history": [{"date": item["date"], "score": item["score"]} for item in records],
            }
        )
    evidenced = [item for item in skills if item["observations"]]
    priority_pool = evidenced or skills
    priority = min(
        priority_pool,
        key=lambda item: item["score"] if item["score"] is not None else 100,
        default=None,
    )
    recommendation = None
    if latest and priority:
        category = next(item.category for item in BANK if item.skill == priority["name"])
        recommendation = {
            "role": target_role,
            "category": category,
            "difficulty": latest.difficulty,
            "skill": priority["name"],
        }
    return {
        "scope": "live",
        "sessions_completed": len(completed),
        "average_score": round(mean(score(session) for session in completed), 1) if completed else None,
        "skill_coverage": round(100 * len(evidenced) / len(taxonomy), 1) if taxonomy else 0,
        "skills": skills,
        "trend": [
            {"date": utc_string(item.completed_at), "score": score(item)} for item in reversed(completed)
        ],
        "recent_sessions": [session_data(item) for item in sessions[:6]],
        "roadmap": {"completed": sum(task.completed for task in tasks), "total": len(tasks)},
        "recommendation": recommendation,
    }


def regenerate_tasks(
    db: Session, actor_id: str, sessions: list[InterviewSession], tasks: list[LearningTask]
) -> int:
    existing = {task.topic_key: task for task in tasks}
    goals = {}
    for session in sessions:
        if session.status != "completed":
            continue
        for question in session.questions:
            if not question.answer:
                continue
            result = question.answer.evaluation
            for topic in result["learning_topics"]:
                goals.setdefault(topic.casefold()[:128], (result["overall_score"], topic, session, question))
    count = 0
    for key, (_, topic, session, question) in sorted(goals.items(), key=lambda pair: pair[1][0])[:6]:
        if key in existing:
            continue
        db.add(
            LearningTask(
                actor_id=actor_id,
                topic_key=key,
                title=f"Practice {topic[:150]}",
                topic=topic[:160],
                activity=f"Review {topic} and write a new answer to: {question.text}",
                minutes=20,
                checkpoint="After one day, explain the topic from memory and check it against a reference.",
                assessment=f"Complete a new {session.difficulty} session in {session.category}. Compare your evidence.",
                source_session_id=session.id,
                source_question_id=question.id,
            )
        )
        count += 1
    return count
