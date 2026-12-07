"""Product research, prioritization, experiment and measurement services."""

from __future__ import annotations

import csv
import hashlib
import io
import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, StringConstraints
from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, String, Text, UniqueConstraint, delete
from sqlalchemy.orm import Mapped, Session, mapped_column

from .db import Base, utcnow

Scope = Literal["live", "demo"]
Severity = Literal["low", "medium", "high"]
Category = Literal["clarity", "evaluation", "roadmap", "onboarding", "reliability", "accessibility", "other"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]
RequiredDescription = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
Bullets = Annotated[list[Description], Field(max_length=25)]
Identifier = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)]
ExperimentStatus = Literal["planned", "running", "completed", "stopped"]
RoadmapStatus = Literal["proposed", "planned", "in_progress", "shipped", "parked"]
FeedbackStatus = Literal["new", "reviewed", "planned", "resolved"]
Horizon = Literal["now", "next", "later"]
MoSCoW = Literal["must", "should", "could", "wont"]
ReportKind = Literal["weekly", "quality", "research", "feature", "experiment"]


def identifier() -> str:
    return uuid4().hex


class WorkspaceRecord:
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=identifier)
    workspace: Mapped[str] = mapped_column(String(64), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)


class Experiment(WorkspaceRecord, Base):
    __tablename__ = "product_experiments"

    name: Mapped[str] = mapped_column(String(160))
    kind: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(16))
    details: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    history: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)


class ExperimentVariant(Base):
    __tablename__ = "product_experiment_variants"

    experiment_id: Mapped[str] = mapped_column(
        ForeignKey("product_experiments.id", ondelete="CASCADE"), primary_key=True
    )
    key: Mapped[str] = mapped_column(String(12), primary_key=True)
    label: Mapped[str] = mapped_column(String(160))


class ExperimentAssignment(Base):
    __tablename__ = "product_experiment_assignments"

    experiment_id: Mapped[str] = mapped_column(
        ForeignKey("product_experiments.id", ondelete="CASCADE"), primary_key=True
    )
    actor_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    variant: Mapped[str] = mapped_column(String(12))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class ExperimentObservation(Base):
    __tablename__ = "product_experiment_observations"

    experiment_id: Mapped[str] = mapped_column(
        ForeignKey("product_experiments.id", ondelete="CASCADE"), primary_key=True
    )
    actor_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    metric: Mapped[str] = mapped_column(String(160), primary_key=True)
    observed: Mapped[bool] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


def purge_participation(db: Session, actor_id: str) -> None:
    db.execute(delete(ExperimentObservation).where(ExperimentObservation.actor_id == actor_id))
    db.execute(delete(ExperimentAssignment).where(ExperimentAssignment.actor_id == actor_id))


class ResearchStudy(WorkspaceRecord, Base):
    __tablename__ = "product_research_studies"

    title: Mapped[str] = mapped_column(String(160))
    objective: Mapped[str] = mapped_column(Text)
    method: Mapped[str] = mapped_column(String(16))
    questions: Mapped[list[str]] = mapped_column(JSON)


class ResearchParticipant(WorkspaceRecord, Base):
    __tablename__ = "product_research_participants"
    __table_args__ = (UniqueConstraint("study_id", "code", name="uq_research_participant_code"),)

    study_id: Mapped[str] = mapped_column(
        ForeignKey("product_research_studies.id", ondelete="CASCADE"), index=True
    )
    code: Mapped[str] = mapped_column(String(32))
    consent: Mapped[bool] = mapped_column(Boolean)
    notes: Mapped[str] = mapped_column(Text)


class ResearchInsight(WorkspaceRecord, Base):
    __tablename__ = "product_research_insights"

    study_id: Mapped[str] = mapped_column(
        ForeignKey("product_research_studies.id", ondelete="CASCADE"), index=True
    )
    participant_id: Mapped[str | None] = mapped_column(
        ForeignKey("product_research_participants.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(160))
    observation: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30))
    severity: Mapped[str] = mapped_column(String(8))
    evidence_url: Mapped[str | None] = mapped_column(Text)


class SurveyResponse(WorkspaceRecord, Base):
    __tablename__ = "product_survey_responses"

    study_id: Mapped[str] = mapped_column(
        ForeignKey("product_research_studies.id", ondelete="CASCADE"), index=True
    )
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("product_research_participants.id", ondelete="CASCADE"), unique=True
    )
    responses: Mapped[list[str]] = mapped_column(JSON)


class ProductFeedback(WorkspaceRecord, Base):
    __tablename__ = "product_feedback"

    source_session_id: Mapped[str | None] = mapped_column(
        ForeignKey("interview_sessions.id", ondelete="CASCADE"), unique=True
    )
    text: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30))
    severity: Mapped[str] = mapped_column(String(8))
    status: Mapped[str] = mapped_column(String(16))
    feature_request: Mapped[str] = mapped_column(Text)


class FeatureProposal(WorkspaceRecord, Base):
    __tablename__ = "product_feature_proposals"

    title: Mapped[str] = mapped_column(String(160))
    user_problem: Mapped[str] = mapped_column(Text)
    reach: Mapped[float | None] = mapped_column(Float)
    impact: Mapped[float | None] = mapped_column(Float)
    confidence: Mapped[float | None] = mapped_column(Float)
    effort: Mapped[float | None] = mapped_column(Float)
    horizon: Mapped[str] = mapped_column(String(8))
    status: Mapped[str] = mapped_column(String(16))
    moscow: Mapped[str] = mapped_column(String(8))
    details: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    history: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)


class ProductSpecification(Base):
    __tablename__ = "product_specifications"

    proposal_id: Mapped[str] = mapped_column(
        ForeignKey("product_feature_proposals.id", ondelete="CASCADE"), primary_key=True
    )
    content: Mapped[dict[str, Any]] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class RequestModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class ExperimentCreate(RequestModel):
    name: Title
    user_problem: Description = ""
    hypothesis: Description = ""
    control: Title = "Control"
    treatment: Title = "Treatment"
    primary_metric: Title = "feedback_actionable"
    guardrails: list[Title] = Field(default_factory=list, max_length=25)
    target_population: Description = ""
    status: ExperimentStatus = "planned"
    kind: Literal["live_ab", "offline_prompt"] = "live_ab"
    observations: Description = ""
    notes: Description = ""
    limitations: Description = ""
    decision: Description = ""
    benchmark_run_ids: list[Identifier] = Field(default_factory=list, max_length=20)


class ExperimentUpdate(RequestModel):
    status: ExperimentStatus | None = None
    observations: Description | None = None
    notes: Description | None = None
    limitations: Description | None = None
    decision: Description | None = None
    benchmark_run_ids: list[Identifier] | None = Field(default=None, max_length=20)


class ObservationCreate(RequestModel):
    metric: Title
    observed: bool


class ResearchStudyCreate(RequestModel):
    title: Title
    objective: RequiredDescription
    method: Literal["interview", "survey"] = "interview"
    questions: Bullets = Field(default_factory=list)


class ParticipantCreate(RequestModel):
    study_id: Identifier
    code: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=2, max_length=32, pattern=r"^[A-Za-z0-9_-]+$"),
    ]
    consent: bool
    notes: Description = ""


class SurveyObservationCreate(RequestModel):
    participant_id: Identifier
    responses: list[RequiredDescription] = Field(min_length=1, max_length=25)


class InsightCreate(RequestModel):
    study_id: Identifier
    title: Title
    observation: RequiredDescription
    category: Category = "other"
    severity: Severity = "medium"
    evidence_url: HttpUrl | None = None
    participant_id: Identifier | None = None


class FeedbackCreate(RequestModel):
    text: RequiredDescription
    category: Category = "other"
    severity: Severity = "medium"
    status: FeedbackStatus = "new"
    feature_request: Description = ""


class FeedbackUpdate(RequestModel):
    category: Category | None = None
    severity: Severity | None = None
    status: FeedbackStatus | None = None
    feature_request: Description | None = None


class CategorizeFeedback(RequestModel):
    text: RequiredDescription


class EvidenceLink(RequestModel):
    kind: Literal["research", "feedback", "benchmark", "analytics", "experiment"]
    id: Identifier


class ProposalCreate(RequestModel):
    title: Title
    user_problem: RequiredDescription
    reach: float | None = Field(default=None, ge=0, le=10_000_000)
    impact: float | None = Field(default=None, ge=0, le=3)
    confidence: float | None = Field(default=None, ge=0, le=100)
    effort: float | None = Field(default=None, gt=0, le=100_000)
    horizon: Horizon = "later"
    status: RoadmapStatus = "proposed"
    moscow: MoSCoW = "could"
    evidence: list[EvidenceLink] = Field(default_factory=list, max_length=25)
    dependencies: list[Identifier] = Field(default_factory=list, max_length=25)
    feasibility: Description = ""
    success_metric: Description = ""
    acceptance_criteria: Bullets = Field(default_factory=list)
    decision: Description = ""


class ProposalUpdate(RequestModel):
    title: Title | None = None
    user_problem: RequiredDescription | None = None
    reach: float | None = Field(default=None, ge=0, le=10_000_000)
    impact: float | None = Field(default=None, ge=0, le=3)
    confidence: float | None = Field(default=None, ge=0, le=100)
    effort: float | None = Field(default=None, gt=0, le=100_000)
    horizon: Horizon | None = None
    status: RoadmapStatus | None = None
    moscow: MoSCoW | None = None
    evidence: list[EvidenceLink] | None = Field(default=None, max_length=25)
    dependencies: list[Identifier] | None = Field(default=None, max_length=25)
    feasibility: Description | None = None
    success_metric: Description | None = None
    acceptance_criteria: Bullets | None = None
    decision: Description | None = None


class SpecificationContent(RequestModel):
    title: Title
    user_problem: RequiredDescription
    audience: Description = ""
    evidence: Bullets = Field(default_factory=list)
    objective: Description = ""
    solution: Description = ""
    user_stories: Bullets = Field(default_factory=list)
    requirements: Bullets = Field(default_factory=list)
    acceptance_criteria: Bullets = Field(default_factory=list)
    success_metrics: Bullets = Field(default_factory=list)
    guardrails: Bullets = Field(default_factory=list)
    non_goals: Bullets = Field(default_factory=list)
    dependencies: Bullets = Field(default_factory=list)
    risks: Bullets = Field(default_factory=list)
    release_criteria: Bullets = Field(default_factory=list)


def rice_score(
    reach: float | None, impact: float | None, confidence: float | None, effort: float | None
) -> float | None:
    if reach is None or impact is None or confidence is None or effort is None:
        return None
    if not all(math.isfinite(value) for value in (reach, impact, confidence, effort)):
        return None
    if reach < 0 or not 0 <= impact <= 3 or not 0 <= confidence <= 100 or effort <= 0:
        return None
    return round(reach * impact * confidence / (100 * effort), 2)


def variant_for(experiment_id: str, actor_id: str) -> Literal["control", "treatment"]:
    bucket = hashlib.sha256(f"{experiment_id}:{actor_id}".encode()).digest()[0]
    return "control" if bucket < 128 else "treatment"


def wilson_interval(successes: int, total: int) -> list[float] | None:
    if total == 0:
        return None
    z = 1.959963984540054
    p = successes / total
    center = p + z**2 / (2 * total)
    margin = z * math.sqrt(p * (1 - p) / total + z**2 / (4 * total**2))
    adjusted_total = 1 + z**2 / total
    return [
        round(100 * max(0, (center - margin) / adjusted_total), 1),
        round(100 * min(1, (center + margin) / adjusted_total), 1),
    ]


def summarize_experiment_metric(
    metric: str, assignments: dict[str, str], observations: dict[str, bool]
) -> dict[str, Any]:
    variants = []
    for variant in ("control", "treatment"):
        actors = {actor_id for actor_id, value in assignments.items() if value == variant}
        observed = actors.intersection(observations)
        positives = sum(observations[actor_id] for actor_id in observed)
        variants.append(
            {
                "variant": variant,
                "assigned": len(actors),
                "observed": len(observed),
                "positives": positives,
                "rate": percentage(positives, len(observed)),
                "interval_95": wilson_interval(positives, len(observed)),
            }
        )
    control, treatment = variants
    delta = None
    if control["observed"] and treatment["observed"]:
        raw_control = control["positives"] / control["observed"]
        raw_treatment = treatment["positives"] / treatment["observed"]
        delta = round(100 * (raw_treatment - raw_control), 1)
    if min(control["observed"], treatment["observed"]) < 30:
        interpretation = (
            "Fewer than 30 observed candidates in at least one variant. Treat the comparison as exploratory."
        )
    else:
        interpretation = "Rates and intervals are descriptive. Check assignment, missing observations and sample planning before drawing causal conclusions."
    return {
        "metric": metric,
        "variants": variants,
        "difference_percentage_points": delta,
        "interpretation": interpretation,
    }


def percentage(numerator: int, denominator: int) -> float | None:
    return round(100 * numerator / denominator, 1) if denominator else None


def audit_entry(action: str, changes: dict[str, Any]) -> dict[str, Any]:
    return {"action": action, "at": utcnow().isoformat(timespec="seconds") + "Z", "changes": changes}


RESEARCH_TEMPLATES = [
    {
        "label": "Preparation habits",
        "questions": [
            "Walk me through how you prepared for your most recent interview.",
            "Where did you look for feedback, and how did you decide what to practice next?",
        ],
    },
    {
        "label": "Trust in feedback",
        "questions": [
            "Tell me about feedback that helped you improve an answer. What made it useful?",
            "When has AI feedback felt inaccurate, inconsistent, or unclear?",
            "What evidence would help you trust or challenge an automated score?",
        ],
    },
    {
        "label": "Retention and career support",
        "questions": [
            "When did you last stop using an interview practice tool? What happened?",
            "What information would help you choose a learning activity after a session?",
            "Which career preparation activity would you return for each week?",
        ],
    },
]
SURVEY_QUESTIONS = [
    {"key": "usefulness", "label": "How actionable was the practice feedback?", "type": "rating_1_to_5"},
    {"key": "trust", "label": "How much did the feedback reflect what you wrote?", "type": "rating_1_to_5"},
    {"key": "next_step", "label": "What would make your next practice session easier?", "type": "free_text"},
]
FEEDBACK_TERMS = {
    "clarity": ("unclear", "confusing", "vague", "explain", "wording", "understand"),
    "evaluation": ("score", "rubric", "evidence", "inaccurate", "evaluation", "answer"),
    "roadmap": ("roadmap", "plan", "learning", "priorities", "task", "practice next"),
    "onboarding": ("onboarding", "sign up", "setup", "start", "first session"),
    "reliability": ("error", "crash", "slow", "broken", "lost", "timeout"),
    "accessibility": ("contrast", "keyboard", "screen reader", "accessibility", "font", "mobile"),
}


def categorize_feedback(source: str) -> dict[str, Any]:
    lowercase = source.casefold()
    ranked = []
    for category, terms in FEEDBACK_TERMS.items():
        matches = [term for term in terms if re.search(rf"\b{re.escape(term)}\b", lowercase)]
        if matches:
            ranked.append((category, len(matches)))
    ranked.sort(key=lambda hit: (-hit[1], hit[0]))
    themes = [category for category, _ in ranked]
    return {
        "summary": source if len(source) <= 240 else source[:237].rstrip() + "…",
        "category": themes[0] if themes else "other",
        "themes": themes,
        "source": source,
        "method": "keyword_suggestion",
    }


def feedback_themes(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups: dict[str, list[str]] = defaultdict(list)
    for item in items:
        groups[item["category"]].append(item["id"])
    return [
        {"label": label, "count": len(ids), "evidence_ids": ids}
        for label, ids in sorted(groups.items(), key=lambda row: (-len(row[1]), row[0]))
    ]


METRIC_DEFINITIONS = {
    "north_star": (
        "Weekly candidates with actionable feedback",
        "candidates",
        "Distinct candidates that completed a session and then rated feedback for that same session actionable in the seven days ending on the selected end date.",
    ),
    "activation": (
        "Activation rate",
        "%",
        "Candidates who started a practice session after onboarding, divided by candidates who completed onboarding in the date range.",
    ),
    "completion": (
        "Interview completion rate",
        "%",
        "Practice sessions started and completed in the date range, divided by sessions started in the date range.",
    ),
    "helpfulness": (
        "Feedback helpfulness rate",
        "%",
        "Sessions whose latest actionable feedback rating is positive, divided by sessions with an actionable feedback rating in the date range.",
    ),
    "repeat_usage": (
        "Repeat usage rate",
        "%",
        "Candidates with a repeat practice start in the date range, divided by candidates with any practice start in that range.",
    ),
    "roadmap_completion": (
        "Roadmap completion rate",
        "%",
        "Tasks checked off by the end date divided by tasks generated for candidates with roadmap activity in the date range. Reopened tasks count as outstanding.",
    ),
    "evaluation_success": (
        "Evaluation success rate",
        "%",
        "Successful evaluations divided by evaluation attempts with a recorded success or failure in the date range.",
    ),
    "latency": (
        "Mean evaluation latency",
        "ms",
        "Mean latency across successful evaluations with a recorded provider latency.",
    ),
    "satisfaction": (
        "Mean satisfaction",
        "/ 5",
        "Mean 1–5 rating, using the latest feedback rating for each session.",
    ),
    "cost_per_completed": (
        "Measured evaluation cost per completed session",
        "USD",
        "Total recorded evaluation cost divided by completed sessions for which every recorded successful evaluation has an estimate.",
    ),
}
ADOPTION_EVENTS = {
    "interview_started": "Practice started",
    "evaluation_requested": "Evaluation requested",
    "feedback_viewed": "Feedback opened",
    "feedback_rated": "Feedback rated",
    "roadmap_generated": "Learning roadmap generated",
    "roadmap_task_completed": "Learning task checked off",
}


@dataclass(frozen=True)
class Event:
    actor_id: str
    event_type: str
    created_at: datetime
    session_id: str | None = None
    payload: dict[str, Any] | None = None


def number(value: Any) -> float | None:
    if (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
        and value >= 0
    ):
        return float(value)
    return None


def ordered_timestamp(value: datetime) -> datetime:
    return value.astimezone(UTC).replace(tzinfo=None) if value.tzinfo else value


def build_analytics(events: list[Event], start: date, end: date, scope: Scope) -> dict[str, Any]:
    history = sorted(
        (event for event in events if ordered_timestamp(event.created_at).date() <= end),
        key=lambda event: ordered_timestamp(event.created_at),
    )
    selected = [event for event in history if ordered_timestamp(event.created_at).date() >= start]
    started: dict[str, Event] = {}
    completed: dict[str, Event] = {}
    answered: set[str] = set()
    onboarded: dict[str, datetime] = {}
    activated: set[str] = set()
    starters: set[str] = set()
    repeat: set[str] = set()
    feedback: dict[str, Event] = {}
    adopted: dict[str, set[str]] = defaultdict(set)
    latencies = []
    counts = Counter(event.event_type for event in selected)
    daily: dict[date, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))

    for event in selected:
        key = event.event_type
        actor = event.actor_id
        session = event.session_id
        timestamp = ordered_timestamp(event.created_at)
        day = timestamp.date()
        data = event.payload or {}
        if key in ADOPTION_EVENTS:
            adopted[key].add(actor)
        if key == "onboarding_completed":
            onboarded.setdefault(actor, timestamp)
        elif key == "interview_started" and session:
            started.setdefault(session, event)
            starters.add(actor)
            daily[day]["started"].add(session)
            if actor in onboarded:
                activated.add(actor)
        elif key == "question_answered" and session in started:
            answered.add(session)
        elif key == "interview_completed" and session:
            completed.setdefault(session, event)
            daily[day]["completed"].add(session)
        elif key == "repeat_session_started":
            repeat.add(actor)
        elif key == "feedback_rated" and session:
            feedback[session] = event
        elif key == "evaluation_succeeded":
            latency = number(data.get("latency_ms", data.get("latency")))
            if latency is not None:
                latencies.append(latency)

    paired = completed.keys() & started.keys()
    paired = {
        session
        for session in paired
        if ordered_timestamp(started[session].created_at) <= ordered_timestamp(completed[session].created_at)
    }
    actionable = {}
    satisfaction = Counter()
    for session, event in feedback.items():
        data = event.payload or {}
        if isinstance(data.get("actionable"), bool):
            actionable[session] = data["actionable"]
        if type(data.get("rating")) is int and 1 <= data["rating"] <= 5:
            satisfaction[data["rating"]] += 1
        if session in completed and data.get("actionable") is True:
            completed_at = ordered_timestamp(completed[session].created_at)
            rated_at = ordered_timestamp(event.created_at)
            if completed_at <= rated_at and completed[session].actor_id == event.actor_id:
                daily[rated_at.date()]["actionable"].add(session)

    week_start = end - timedelta(days=6)
    weekly_completed: dict[str, Event] = {}
    weekly_feedback: dict[str, Event] = {}
    roadmap_tasks: dict[str, int] = {}
    tasks_completed: dict[str, set[str]] = defaultdict(set)
    roadmap_active = set()
    costs: dict[str, list[float | None]] = defaultdict(list)
    cohort_starts: dict[str, list[date]] = defaultdict(list)
    for event in history:
        key = event.event_type
        actor = event.actor_id
        session = event.session_id
        day = ordered_timestamp(event.created_at).date()
        data = event.payload or {}
        if key == "interview_started":
            cohort_starts[actor].append(day)
        elif key == "interview_completed" and session and day >= week_start:
            weekly_completed.setdefault(session, event)
        elif key == "feedback_rated" and session and day >= week_start:
            weekly_feedback[session] = event
        elif key == "evaluation_succeeded" and session in completed:
            costs[session].append(
                number(data.get("cost", data.get("estimated_cost", data.get("estimated_cost_usd"))))
            )
        elif key == "roadmap_generated":
            task_count = number(data.get("task_count"))
            if task_count is not None:
                roadmap_tasks[actor] = int(task_count)
        elif key in {"roadmap_task_completed", "roadmap_task_reopened"} and data.get("task_id"):
            task = str(data["task_id"])
            if key == "roadmap_task_completed":
                tasks_completed[actor].add(task)
            else:
                tasks_completed[actor].discard(task)
        if day >= start and key in {"roadmap_generated", "roadmap_task_completed", "roadmap_task_reopened"}:
            roadmap_active.add(actor)
    weekly = {
        event.actor_id
        for session, event in weekly_feedback.items()
        if session in weekly_completed
        and (event.payload or {}).get("actionable") is True
        and weekly_completed[session].actor_id == event.actor_id
        and ordered_timestamp(weekly_completed[session].created_at) <= ordered_timestamp(event.created_at)
    }
    task_count = sum(roadmap_tasks.get(actor, 0) for actor in roadmap_active)
    tasks_done = sum(
        min(len(tasks_completed[actor]), roadmap_tasks.get(actor, 0)) for actor in roadmap_active
    )
    evaluated = counts["evaluation_succeeded"] + counts["evaluation_failed"]
    satisfaction_count = satisfaction.total()
    measured_costs = [
        sum(cost for cost in costs[session] if cost is not None)
        for session in completed
        if costs[session] and None not in costs[session]
    ]
    metrics = []

    def metric(key: str, value: float | int | None, numerator: float | int, denominator: int) -> None:
        label, unit, definition = METRIC_DEFINITIONS[key]
        metrics.append(
            {
                "key": key,
                "label": label,
                "value": value,
                "unit": unit,
                "definition": definition,
                "numerator": numerator,
                "denominator": denominator,
            }
        )

    metric(
        "north_star", len(weekly), len(weekly), len({event.actor_id for event in weekly_completed.values()})
    )
    metric("activation", percentage(len(activated), len(onboarded)), len(activated), len(onboarded))
    metric("completion", percentage(len(paired), len(started)), len(paired), len(started))
    positives = sum(actionable.values())
    metric("helpfulness", percentage(positives, len(actionable)), positives, len(actionable))
    repeat_starters = len(starters & repeat)
    metric("repeat_usage", percentage(repeat_starters, len(starters)), repeat_starters, len(starters))
    metric("roadmap_completion", percentage(tasks_done, task_count), tasks_done, task_count)
    metric(
        "evaluation_success",
        percentage(counts["evaluation_succeeded"], evaluated),
        counts["evaluation_succeeded"],
        evaluated,
    )
    total_latency = sum(latencies)
    metric(
        "latency",
        round(total_latency / len(latencies), 1) if latencies else None,
        total_latency,
        len(latencies),
    )
    score_total = sum(rating * count for rating, count in satisfaction.items())
    metric(
        "satisfaction",
        round(score_total / satisfaction_count, 2) if satisfaction_count else None,
        score_total,
        satisfaction_count,
    )
    cost_total = sum(measured_costs)
    metric(
        "cost_per_completed",
        round(cost_total / len(measured_costs), 6) if measured_costs else None,
        cost_total,
        len(measured_costs),
    )

    recommendations = []
    if len(started) >= 3 and (len(started) - len(paired)) / len(started) >= 0.25:
        recommendations.append(
            {
                "text": f"Investigate where candidates stopped in the {len(started) - len(paired)} started sessions without a recorded completion in this window.",
                "evidence_id": "completion",
            }
        )
    if len(actionable) >= 3 and positives < len(actionable):
        recommendations.append(
            {
                "text": f"Review the feedback rubric and UX for the {len(actionable) - positives} sessions rated unactionable.",
                "evidence_id": "helpfulness",
            }
        )
    if counts["evaluation_failed"]:
        recommendations.append(
            {
                "text": f"Inspect provider errors for {counts['evaluation_failed']} recorded evaluation failures.",
                "evidence_id": "evaluation_success",
            }
        )

    cohorts: dict[date, list[bool]] = defaultdict(list)
    for dates in cohort_starts.values():
        first = dates[0]
        cohort_week = first - timedelta(days=first.weekday())
        if start <= first and cohort_week + timedelta(days=13) <= end:
            cohorts[cohort_week].append(
                any(7 <= (observed - cohort_week).days <= 13 for observed in dates[1:])
            )

    return {
        "scope": scope,
        "days": (end - start).days + 1,
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "metrics": metrics,
        "funnel": [
            {"label": "Started", "count": len(started)},
            {"label": "Answered", "count": len(answered | paired)},
            {"label": "Completed", "count": len(paired)},
            {
                "label": "Rated actionable",
                "count": len(paired & set().union(*(keys["actionable"] for keys in daily.values()))),
            },
        ],
        "time_series": [
            {
                "date": day.isoformat(),
                **{key: len(daily[day][key]) for key in ("started", "completed", "actionable")},
            }
            for day in (start + timedelta(days=increment) for increment in range((end - start).days + 1))
        ],
        "adoption": [{"label": label, "count": len(adopted[key])} for key, label in ADOPTION_EVENTS.items()],
        "satisfaction": [{"label": str(rating), "count": satisfaction[rating]} for rating in range(1, 6)],
        "cohorts": [
            {"week": week.isoformat(), "candidates": len(returns), "returned": sum(returns)}
            for week, returns in sorted(cohorts.items())
            if len(returns) >= 5
        ],
        "cohort_definition": "First recorded practice start by UTC calendar week. Return counts practice starts in the next calendar week. A cohort needs five candidates and a complete follow-up week.",
        "recommendations": recommendations,
        "event_counts": dict(sorted(counts.items())),
        "events_total": len(selected),
    }


def demo_events(end: date) -> list[Event]:
    events = []
    for index in range(24):
        d = end - timedelta(days=(index * 7 + index // 3) % 21)
        at = datetime.combine(d, datetime.min.time()) + timedelta(hours=9 + index % 4)
        actor = f"sample-{index % 10}"
        session = f"sample-session-{index}"
        sequence = [
            ("onboarding_completed", {}),
            ("interview_started", {}),
        ]
        if index >= 10:
            sequence.append(("repeat_session_started", {}))
        if index % 5 == 0:
            sequence.append(("interview_abandoned", {}))
        else:
            sequence.extend(
                [
                    ("question_answered", {}),
                    ("evaluation_requested", {}),
                    ("evaluation_succeeded", {"latency_ms": float(70 + index * 9)}),
                    ("interview_completed", {}),
                    ("feedback_viewed", {}),
                    ("feedback_rated", {"actionable": index % 4 != 0, "rating": 2 + index % 4}),
                ]
            )
            if index % 3:
                sequence.extend(
                    [
                        ("roadmap_generated", {"task_count": 3}),
                        ("roadmap_task_completed", {"task_id": session + "-task-1"}),
                    ]
                )
        for position, (key, payload) in enumerate(sequence):
            events.append(Event(actor, key, at + timedelta(minutes=position), session, payload))
    return events


def csv_value(value: Any) -> Any:
    if isinstance(value, str) and (
        value.lstrip().startswith(("=", "+", "-", "@")) or value.startswith(("\t", "\r", "\n"))
    ):
        return "'" + value
    return value


def csv_export(columns: list[str], rows: list[list[Any]]) -> str:
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(columns)
    writer.writerows([csv_value(value) for value in row] for row in rows)
    return output.getvalue()


def markdown_specification(specification: dict[str, Any], scope: Scope) -> str:
    sections = [f"# {specification['title']}"]
    if scope == "demo":
        sections.append("> Synthetic demonstration specification. Values and evidence are illustrative.")
    labels = {
        "user_problem": "User problem",
        "audience": "Target audience",
        "evidence": "Supporting evidence",
        "objective": "Product objective",
        "solution": "Proposed solution",
        "user_stories": "User stories",
        "requirements": "Functional requirements",
        "acceptance_criteria": "Acceptance criteria",
        "success_metrics": "Success metrics",
        "guardrails": "Guardrail metrics",
        "non_goals": "Non-goals",
        "dependencies": "Dependencies",
        "risks": "Risks",
        "release_criteria": "Release criteria",
    }
    for key, title in labels.items():
        value = specification.get(key)
        if value:
            content = "\n".join(f"- {item}" for item in value) if isinstance(value, list) else value
            sections.append(f"## {title}\n\n{content}")
    return "\n\n".join(sections) + "\n"


SAMPLE_CREATED_AT = "2026-01-01T00:00:00Z"
SAMPLE_RESEARCH = {
    "studies": [
        {
            "id": "sample-study",
            "title": "Practice feedback discovery",
            "method": "interview",
            "objective": "Explore how candidates choose their next preparation activity after feedback.",
            "questions": [question for template in RESEARCH_TEMPLATES for question in template["questions"]],
            "created_at": SAMPLE_CREATED_AT,
        }
    ],
    "participants": [],
    "insights": [
        {
            "id": "sample-insight",
            "study_id": "sample-study",
            "title": "Traceable action items",
            "observation": "Illustrative product hypothesis: tying each suggested activity to an answer excerpt could make next steps easier to choose.",
            "category": "roadmap",
            "severity": "medium",
            "evidence_url": None,
            "participant_id": None,
            "created_at": SAMPLE_CREATED_AT,
        }
    ],
}
SAMPLE_FEEDBACK = [
    {
        "id": "sample-feedback-1",
        "text": "Illustrative issue: a score may be hard to interpret when the rubric does not highlight supporting evidence.",
        "category": "evaluation",
        "severity": "medium",
        "status": "reviewed",
        "feature_request": "Show a quoted excerpt for each scored dimension where evidence exists.",
        "created_at": SAMPLE_CREATED_AT,
    },
    {
        "id": "sample-feedback-2",
        "text": "Illustrative issue: candidates may need a smaller first task after a practice session.",
        "category": "roadmap",
        "severity": "low",
        "status": "new",
        "feature_request": "Offer one recommended action first.",
        "created_at": SAMPLE_CREATED_AT,
    },
]
SAMPLE_EXPERIMENT = {
    **ExperimentCreate(
        name="Evidence-grounded prompt comparison",
        kind="offline_prompt",
        status="planned",
        user_problem="Practice feedback can assert evidence that the candidate never wrote.",
        hypothesis="Evidence constraints may reduce grounding failures while maintaining score agreement.",
        control="V1 · Baseline",
        treatment="V3 · Evidence-grounded",
        primary_metric="Evidence-grounding failure rate",
        guardrails=["Invalid output rate", "Mean absolute error", "Mean latency"],
        target_population="Original development benchmark cases with provisional scoring labels",
        notes="Run the development preset in AI Evaluation Center with V1 and V3 on identical cases, then attach the resulting run to an offline experiment in the recorded workspace.",
        limitations="Mock runs exercise software and comparisons. A separate Gemini run and manual label review are needed to assess model quality.",
        decision="Retain both versions for comparison until provider runs and label review are available.",
    ).model_dump(),
    "id": "sample-experiment",
    "created_at": SAMPLE_CREATED_AT,
    "sample_size": 0,
    "history": [],
}


def sample_proposals() -> list[dict[str, Any]]:
    proposals = [
        (
            ProposalCreate(
                title="Evidence-Grounded Interview Feedback",
                user_problem="Candidates need to understand how their written answer contributed to practice feedback.",
                reach=150,
                impact=2,
                confidence=65,
                effort=3,
                horizon="now",
                status="in_progress",
                moscow="must",
                evidence=[EvidenceLink(kind="feedback", id="sample-feedback-1")],
                feasibility="Validate exact answer excerpts against submitted text before rendering.",
                success_metric="Sessions with actionable feedback and valid supporting excerpts",
                acceptance_criteria=[
                    "Every displayed excerpt occurs in the answer",
                    "Uncertain rubric dimensions explain missing evidence",
                ],
                decision="Prototype with offline cases before external-provider validation.",
            ),
            SpecificationContent(
                title="Evidence-Grounded Interview Feedback",
                user_problem="Candidates need to understand how their written answer contributed to practice feedback.",
                audience="Students and early-career interview candidates",
                evidence=["Illustrative feedback record sample-feedback-1"],
                objective="Make a candidate's next preparation action clear and explain the score with verifiable evidence.",
                solution="Show scored rubric dimensions, source excerpts, missing concepts and a prioritized improvement.",
                user_stories=["As a candidate I can inspect an excerpt before acting on a recommendation."],
                requirements=[
                    "Validate the evaluator output schema",
                    "Reject excerpts absent from the answer",
                ],
                acceptance_criteria=["Unsupported quotes never appear in the candidate report"],
                success_metrics=["Session feedback reported actionable"],
                guardrails=["Evidence-grounding failures", "Invalid output rate"],
                non_goals=["Employment selection"],
                dependencies=["Versioned rubric and evaluator"],
                risks=["Evidence may be incomplete even when it is quoted correctly"],
                release_criteria=[
                    "Deterministic regression tests pass",
                    "Review held-out provider evaluations before provider promotion",
                ],
            ),
        ),
        (
            ProposalCreate(
                title="Personalized Skill Improvement Roadmap",
                user_problem="Candidates struggle to pick a study activity after practice feedback.",
                reach=110,
                impact=2,
                confidence=55,
                effort=4,
                horizon="next",
                status="planned",
                moscow="should",
                evidence=[EvidenceLink(kind="research", id="sample-insight")],
                dependencies=["sample-feature-1"],
                feasibility="Create study tasks from recorded evaluation gaps and keep links to those evaluations.",
                success_metric="Generated roadmap tasks checked off",
                acceptance_criteria=[
                    "Each task links to a recorded weakness",
                    "Candidates can complete and revisit tasks",
                ],
            ),
            SpecificationContent(
                title="Personalized Skill Improvement Roadmap",
                user_problem="Candidates struggle to pick a study activity after practice feedback.",
                audience="Candidates with at least one evaluated practice answer",
                evidence=["Illustrative research hypothesis sample-insight"],
                objective="Help candidates choose a bounded learning activity and return for reassessment.",
                solution="Use identified gaps to propose a topic, practice activity, effort estimate and checkpoint.",
                user_stories=["As a candidate I can understand why a task appears and record progress."],
                requirements=["Persist task completion", "Link tasks to evaluation evidence"],
                acceptance_criteria=[
                    "Task progress survives reload",
                    "Every generated task links to its source evaluation",
                ],
                success_metrics=["Roadmap completion rate", "Repeat practice rate"],
                guardrails=["Unsupported skill claims"],
                non_goals=["Credentialing or career placement"],
                dependencies=["Evidence-grounded evaluations"],
                risks=["Sparse practice data limits coverage"],
                release_criteria=["Verify practice-to-roadmap workflow with realistic answers"],
            ),
        ),
        (
            ProposalCreate(
                title="Prompt Quality Evaluation and Monitoring",
                user_problem="Operators need reproducible comparisons before changing the active prompt.",
                reach=50,
                impact=3,
                confidence=60,
                effort=4,
                horizon="now",
                status="planned",
                moscow="must",
                evidence=[EvidenceLink(kind="experiment", id="sample-experiment")],
                feasibility="Run the same prompt inputs and record config, output and measurements per case.",
                success_metric="Version comparisons with reproducible configuration",
                acceptance_criteria=[
                    "Show failure cases and report reference label provenance",
                    "Keep offline and live-provider outcomes visibly distinct",
                ],
            ),
            SpecificationContent(
                title="Prompt Quality Evaluation and Monitoring",
                user_problem="Operators need reproducible comparisons before changing the active prompt.",
                audience="Product operators and AI evaluation researchers",
                evidence=["Illustrative offline experiment sample-experiment"],
                objective="Help operators compare score agreement, robustness and operational measures.",
                solution="Compare versioned prompts on identical datasets and inspect case-level output and failures.",
                user_stories=["As an operator I can reproduce a run before switching the active prompt."],
                requirements=[
                    "Persist prompt version, model, provider and dataset split",
                    "Export per-case benchmark results",
                ],
                acceptance_criteria=[
                    "Held-out cases are separated from development examples",
                    "Mock runs are identified",
                ],
                success_metrics=["Evidence-grounding failure rate", "Mean absolute score error"],
                guardrails=["Provider latency", "Cost when measured"],
                non_goals=["Automatic prompt promotion"],
                dependencies=["Dataset and validated evaluation schema"],
                risks=["Provisional reference labels can bias agreement"],
                release_criteria=[
                    "Repeat comparison with pinned settings",
                    "Review failures before active prompt change",
                ],
            ),
        ),
    ]
    items = []
    for index, (proposal, specification) in enumerate(proposals, start=1):
        items.append(
            {
                **proposal.model_dump(),
                "id": f"sample-feature-{index}",
                "created_at": SAMPLE_CREATED_AT,
                "rice_score": rice_score(
                    proposal.reach, proposal.impact, proposal.confidence, proposal.effort
                ),
                "specification": specification.model_dump(),
                "history": [],
            }
        )
    return items


REPORT_TITLES = {
    "weekly": "Weekly product review",
    "quality": "AI quality report",
    "research": "User research summary",
    "feature": "Feature performance report",
    "experiment": "Experiment report",
}


def report_entry(label: str, value: Any, evidence_id: str | None = None) -> dict[str, Any]:
    return {"label": label, "value": str(value), "evidence_id": evidence_id}


def markdown_report(report: dict[str, Any]) -> str:
    sections = [f"# {report['title']}", f"Generated {report['generated_at']} · {report['scope_label']}"]
    for section in report["sections"]:
        lines = [f"## {section['title']}"]
        for entry in section["entries"]:
            citation = f" (evidence: {entry['evidence_id']})" if entry["evidence_id"] else ""
            lines.append(f"- **{entry['label']}**. {entry['value']}{citation}")
        sections.append("\n".join(lines))
    sections.append("## Limitations\n" + "\n".join(f"- {limitation}" for limitation in report["limitations"]))
    return "\n\n".join(sections) + "\n"
