"""HTTP endpoints for the restricted Product Intelligence workspace."""

from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import and_, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import Actor, get_actor, require_admin
from .candidate import Feedback, InterviewSession
from .db import get_db, utc_string, utcnow
from .events import AnalyticsEvent, record_event
from .product import (
    METRIC_DEFINITIONS,
    REPORT_TITLES,
    RESEARCH_TEMPLATES,
    SAMPLE_EXPERIMENT,
    SAMPLE_FEEDBACK,
    SAMPLE_RESEARCH,
    SURVEY_QUESTIONS,
    CategorizeFeedback,
    Event,
    EvidenceLink,
    Experiment,
    ExperimentAssignment,
    ExperimentCreate,
    ExperimentObservation,
    ExperimentUpdate,
    ExperimentVariant,
    FeatureProposal,
    FeedbackCreate,
    FeedbackUpdate,
    InsightCreate,
    ObservationCreate,
    ParticipantCreate,
    ProductFeedback,
    ProductSpecification,
    ProposalCreate,
    ProposalUpdate,
    ReportKind,
    ResearchInsight,
    ResearchParticipant,
    ResearchStudy,
    ResearchStudyCreate,
    Scope,
    SpecificationContent,
    SurveyObservationCreate,
    SurveyResponse,
    audit_entry,
    build_analytics,
    categorize_feedback,
    csv_export,
    demo_events,
    feedback_themes,
    markdown_report,
    markdown_specification,
    report_entry,
    rice_score,
    sample_proposals,
    summarize_experiment_metric,
    variant_for,
)

router = APIRouter(prefix="/product", tags=["Product Intelligence"])
DB = Annotated[Session, Depends(get_db)]
Operator = Annotated[Actor, Depends(require_admin)]
Candidate = Annotated[Actor, Depends(get_actor)]
DayCount = Annotated[int, Query(ge=1, le=365)]
PRODUCT_SAMPLE_LABEL = "Synthetic demonstration data"
PRODUCT_LIVE_LABEL = "Recorded workspace data"


def namespace(actor: Actor) -> str:
    return actor.id if actor.workspace == "demo" else actor.workspace


def data_label(scope: Scope) -> str:
    return PRODUCT_SAMPLE_LABEL if scope == "demo" else PRODUCT_LIVE_LABEL


def find(db: Session, model: type, id: str, actor: Actor):
    item = db.get(model, id)
    if item is None or item.workspace != namespace(actor):
        raise HTTPException(404, "The requested workspace record was not found.")
    return item


def public(item: Any) -> dict[str, Any]:
    data = {}
    for column in item.__table__.columns:
        if column.name in {"workspace", "source_session_id"}:
            continue
        value = getattr(item, column.name)
        data[column.name] = utc_string(value) if isinstance(value, datetime) else value
    return data


def all_records(db: Session, model: type, actor: Actor):
    return db.scalars(
        select(model).where(model.workspace == namespace(actor)).order_by(model.created_at.desc(), model.id)
    )


def analytics_data(db: Session, actor: Actor, scope: Scope, start: date, end: date) -> dict[str, Any]:
    if scope == "demo":
        events = demo_events(end)
    else:
        query = select(AnalyticsEvent).where(
            AnalyticsEvent.workspace == actor.workspace,
            AnalyticsEvent.created_at < datetime.combine(end + timedelta(days=1), datetime.min.time()),
        )
        if actor.workspace == "demo":
            query = query.where(AnalyticsEvent.actor_id == actor.id)
        events = [
            Event(event.actor_id, event.event_type, event.created_at, event.session_id, event.payload)
            for event in db.scalars(query)
        ]
    result = build_analytics(events, start, end, scope)
    return {**result, "scope_label": data_label(scope)}


def window(days: int, from_date: date | None, to_date: date | None) -> tuple[date, date]:
    end = to_date or utcnow().date()
    try:
        start = from_date or end - timedelta(days=days - 1)
    except OverflowError as error:
        raise HTTPException(422, "Select a valid date range.") from error
    if end.year >= 9999 or start.year < 1900 or start > end or (end - start).days >= 365:
        raise HTTPException(422, "Select an ordered date range of at most 365 days.")
    return start, end


def download(content: str, filename: str, media_type: str) -> Response:
    return Response(
        content, media_type=media_type, headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.get("/analytics")
def analytics(
    db: DB,
    actor: Operator,
    days: DayCount = 30,
    scope: Scope = "live",
    from_date: date | None = None,
    to_date: date | None = None,
):
    return analytics_data(db, actor, scope, *window(days, from_date, to_date))


@router.get("/analytics/export")
def export_analytics(
    db: DB,
    actor: Operator,
    days: DayCount = 30,
    scope: Scope = "live",
    from_date: date | None = None,
    to_date: date | None = None,
):
    data = analytics_data(db, actor, scope, *window(days, from_date, to_date))
    rows = [
        [
            data["scope_label"],
            data["start_date"],
            data["end_date"],
            metric["key"],
            metric["label"],
            metric["value"],
            metric["unit"],
            metric["numerator"],
            metric["denominator"],
            metric["definition"],
        ]
        for metric in data["metrics"]
    ]
    return download(
        csv_export(
            [
                "scope",
                "start_date",
                "end_date",
                "metric",
                "label",
                "value",
                "unit",
                "numerator",
                "denominator",
                "definition",
            ],
            rows,
        ),
        "hirelens-analytics.csv",
        "text/csv",
    )


def research_data(db: Session, actor: Actor, scope: Scope) -> dict[str, Any]:
    if scope == "demo":
        data = {**SAMPLE_RESEARCH, "survey_responses": []}
    else:
        models = {
            "studies": ResearchStudy,
            "participants": ResearchParticipant,
            "insights": ResearchInsight,
            "survey_responses": SurveyResponse,
        }
        data = {
            key: [public(item) for item in all_records(db, model, actor)] for key, model in models.items()
        }
    return {
        "scope": scope,
        "scope_label": data_label(scope),
        **data,
        "templates": RESEARCH_TEMPLATES,
        "survey_questions": SURVEY_QUESTIONS,
        "synthesis": feedback_themes(data["insights"]),
    }


@router.get("/research")
def research(db: DB, actor: Operator, scope: Scope = "live"):
    return research_data(db, actor, scope)


@router.post("/research/studies", status_code=201)
def create_study(body: ResearchStudyCreate, db: DB, actor: Operator):
    details = body.model_dump()
    if not body.questions:
        details["questions"] = (
            [row["label"] for row in SURVEY_QUESTIONS]
            if body.method == "survey"
            else RESEARCH_TEMPLATES[0]["questions"]
        )
    study = ResearchStudy(workspace=namespace(actor), **details)
    db.add(study)
    db.commit()
    return public(study)


@router.post("/research/participants", status_code=201)
def create_participant(body: ParticipantCreate, db: DB, actor: Operator):
    find(db, ResearchStudy, body.study_id, actor)
    if not body.consent and body.notes:
        raise HTTPException(422, "Participant notes require consent.")
    participant = ResearchParticipant(workspace=namespace(actor), **body.model_dump())
    db.add(participant)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "A participant with this code already exists in the study.") from error
    return public(participant)


@router.delete("/research/participants/{participant_id}", status_code=204)
def delete_participant(participant_id: str, db: DB, actor: Operator):
    participant = find(db, ResearchParticipant, participant_id, actor)
    db.execute(delete(ResearchInsight).where(ResearchInsight.participant_id == participant.id))
    db.delete(participant)
    db.commit()
    return Response(status_code=204)


def consented_participant(
    db: Session, participant_id: str, study_id: str, actor: Actor
) -> ResearchParticipant:
    participant = find(db, ResearchParticipant, participant_id, actor)
    if participant.study_id != study_id or not participant.consent:
        raise HTTPException(422, "The participant must consent and belong to the selected study.")
    return participant


@router.post("/research/studies/{study_id}/responses", status_code=201)
def record_survey_response(study_id: str, body: SurveyObservationCreate, db: DB, actor: Operator):
    study = find(db, ResearchStudy, study_id, actor)
    participant = consented_participant(db, body.participant_id, study.id, actor)
    if study.method != "survey" or len(body.responses) != len(study.questions):
        raise HTTPException(422, "Provide one response for each question in the survey.")
    item = SurveyResponse(
        workspace=namespace(actor), study_id=study.id, participant_id=participant.id, responses=body.responses
    )
    db.add(item)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "This participant already has a response for the survey.") from error
    return public(item)


@router.post("/research/insights", status_code=201)
def create_insight(body: InsightCreate, db: DB, actor: Operator):
    study = find(db, ResearchStudy, body.study_id, actor)
    if body.participant_id:
        consented_participant(db, body.participant_id, study.id, actor)
    insight = ResearchInsight(workspace=namespace(actor), **body.model_dump(mode="json"))
    db.add(insight)
    db.commit()
    return public(insight)


def candidate_feedback_statement(actor: Actor):
    owners = (
        InterviewSession.actor_id == actor.id
        if actor.workspace == "demo"
        else InterviewSession.actor_id.startswith("live-")
    )
    return (
        select(Feedback, ProductFeedback)
        .join(InterviewSession, Feedback.session_id == InterviewSession.id)
        .outerjoin(
            ProductFeedback,
            and_(
                ProductFeedback.source_session_id == Feedback.session_id,
                ProductFeedback.workspace == namespace(actor),
            ),
        )
        .where(owners, Feedback.comment != "")
    )


def feedback_item(feedback: Feedback, classification: ProductFeedback | None) -> dict[str, Any]:
    details = (
        public(classification)
        if classification
        else {
            "category": categorize_feedback(feedback.comment)["category"],
            "severity": "medium",
            "status": "new",
            "feature_request": "",
        }
    )
    return {
        **details,
        "id": f"session:{feedback.session_id}",
        "text": feedback.comment,
        "rating": feedback.rating,
        "actionable": feedback.actionable,
        "created_at": utc_string(feedback.created_at),
        "source": "practice_feedback",
    }


def feedback_data(db: Session, actor: Actor, scope: Scope) -> dict[str, Any]:
    if scope == "demo":
        items = SAMPLE_FEEDBACK
    else:
        records = (
            select(ProductFeedback)
            .where(ProductFeedback.workspace == namespace(actor), ProductFeedback.source_session_id.is_(None))
            .order_by(ProductFeedback.created_at.desc())
        )
        items = [public(record) for record in db.scalars(records)]
        items.extend(
            feedback_item(feedback, classification)
            for feedback, classification in db.execute(candidate_feedback_statement(actor))
        )
        items.sort(key=lambda row: row["created_at"], reverse=True)
    return {
        "scope": scope,
        "scope_label": data_label(scope),
        "items": items,
        "themes": feedback_themes(items),
    }


@router.get("/feedback")
def feedback_list(db: DB, actor: Operator, scope: Scope = "live"):
    return feedback_data(db, actor, scope)


@router.post("/feedback", status_code=201)
def create_feedback(body: FeedbackCreate, db: DB, actor: Operator):
    item = ProductFeedback(workspace=namespace(actor), **body.model_dump())
    db.add(item)
    db.commit()
    return public(item)


@router.post("/feedback/categorize")
def feedback_categorization(body: CategorizeFeedback, actor: Operator):
    return categorize_feedback(body.text)


@router.patch("/feedback/{feedback_id}")
def update_feedback(feedback_id: str, body: FeedbackUpdate, db: DB, actor: Operator):
    candidate = None
    if feedback_id.startswith("session:"):
        source = db.execute(
            candidate_feedback_statement(actor).where(
                Feedback.session_id == feedback_id.removeprefix("session:")
            )
        ).one_or_none()
        if source is None:
            raise HTTPException(404, "The requested workspace record was not found.")
        candidate, item = source
        if item is None:
            item = ProductFeedback(
                workspace=namespace(actor),
                source_session_id=candidate.session_id,
                text="",
                category=categorize_feedback(candidate.comment)["category"],
                severity="medium",
                status="new",
                feature_request="",
            )
            db.add(item)
    else:
        item = find(db, ProductFeedback, feedback_id, actor)
    for key, value in body.model_dump(exclude_none=True).items():
        setattr(item, key, value)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Feedback classification changed. Refresh and retry.") from error
    return feedback_item(candidate, item) if candidate else public(item)


def quality_runs(db: Session, actor: Actor, ids: list[str] | None = None):
    from .quality_routes import QualityRun

    query = select(QualityRun).where(QualityRun.owner_id == actor.id, QualityRun.kind == "benchmark")
    if ids is not None:
        query = query.where(QualityRun.id.in_(ids))
    return db.scalars(
        query.order_by(QualityRun.created_at.desc()).limit(len(ids) if ids is not None else 10)
    ).all()


def benchmark_cases(run: Any) -> set[str]:
    return {
        row["case_id"]
        for comparison in run.payload.get("comparisons", [])
        for row in comparison.get("rows", [])
        if row.get("case_id")
    }


def verify_offline_runs(db: Session, actor: Actor, run_ids: list[str], kind: str) -> None:
    if not run_ids:
        return
    if kind != "offline_prompt":
        raise HTTPException(422, "Attach benchmark runs to an offline prompt experiment.")
    if len(run_ids) != len(set(run_ids)):
        raise HTTPException(422, "Select distinct benchmark runs.")
    runs = quality_runs(db, actor, run_ids)
    if len(runs) != len(run_ids):
        raise HTTPException(422, "Select benchmark runs from this workspace.")


def experiment_item(db: Session, experiment: Experiment, actor: Actor) -> dict[str, Any]:
    details = dict(experiment.details)
    run_ids = details.get("benchmark_run_ids", [])
    if experiment.kind == "offline_prompt":
        runs = quality_runs(db, actor, run_ids) if run_ids else []
        size = len(set().union(*(benchmark_cases(run) for run in runs)))
    else:
        size = db.scalar(
            select(func.count())
            .select_from(ExperimentAssignment)
            .where(ExperimentAssignment.experiment_id == experiment.id)
        )
    variants = db.scalars(
        select(ExperimentVariant).where(ExperimentVariant.experiment_id == experiment.id)
    ).all()
    return {
        **details,
        **{variant.key: variant.label for variant in variants},
        "id": experiment.id,
        "name": experiment.name,
        "kind": experiment.kind,
        "status": experiment.status,
        "sample_size": size,
        "created_at": utc_string(experiment.created_at),
        "history": experiment.history,
    }


def experiment_data(db: Session, actor: Actor, scope: Scope) -> dict[str, Any]:
    items = (
        [SAMPLE_EXPERIMENT]
        if scope == "demo"
        else [experiment_item(db, item, actor) for item in all_records(db, Experiment, actor)]
    )
    return {"scope": scope, "scope_label": data_label(scope), "items": items}


@router.get("/experiments")
def experiments(db: DB, actor: Operator, scope: Scope = "live"):
    return experiment_data(db, actor, scope)


@router.post("/experiments", status_code=201)
def create_experiment(body: ExperimentCreate, db: DB, actor: Operator):
    verify_offline_runs(db, actor, body.benchmark_run_ids, body.kind)
    if body.control == body.treatment:
        raise HTTPException(422, "Give the control and treatment distinct labels.")
    keys = {"name", "kind", "status", "control", "treatment"}
    item = Experiment(
        workspace=namespace(actor),
        name=body.name,
        kind=body.kind,
        status=body.status,
        details=body.model_dump(exclude=keys),
        history=[audit_entry("created", {"status": body.status, "decision": body.decision})],
    )
    db.add(item)
    db.flush()
    db.add_all(
        [
            ExperimentVariant(experiment_id=item.id, key="control", label=body.control),
            ExperimentVariant(experiment_id=item.id, key="treatment", label=body.treatment),
        ]
    )
    db.commit()
    return experiment_item(db, item, actor)


@router.patch("/experiments/{experiment_id}")
def update_experiment(experiment_id: str, body: ExperimentUpdate, db: DB, actor: Operator):
    item = find(db, Experiment, experiment_id, actor)
    changes = body.model_dump(exclude_none=True)
    if body.benchmark_run_ids is not None:
        verify_offline_runs(db, actor, body.benchmark_run_ids, item.kind)
    if body.status and item.status in {"completed", "stopped"} and item.status != body.status:
        raise HTTPException(409, "Create a new experiment to resume a completed or stopped comparison.")
    if changes:
        item.history = [*item.history, audit_entry("updated", changes)]
        item.status = changes.pop("status", item.status)
        item.details = {**item.details, **changes}
        db.commit()
    return experiment_item(db, item, actor)


def experiment_access(db: Session, experiment_id: str, actor: Actor) -> Experiment:
    item = find(db, Experiment, experiment_id, actor)
    if item.kind != "live_ab" or item.status != "running":
        raise HTTPException(409, "The live experiment is not accepting observations.")
    return item


@router.post("/experiments/{experiment_id}/assignment")
def assign_variant(experiment_id: str, db: DB, actor: Candidate):
    item = experiment_access(db, experiment_id, actor)
    identity = (item.id, actor.id)
    assignment = db.get(ExperimentAssignment, identity)
    if assignment is None:
        assignment = ExperimentAssignment(
            experiment_id=item.id, actor_id=actor.id, variant=variant_for(item.id, actor.id)
        )
        db.add(assignment)
        record_event(
            db,
            actor,
            "experiment_variant_assigned",
            metadata={"experiment_id": item.id, "variant": assignment.variant},
        )
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            assignment = db.get(ExperimentAssignment, identity)
            if assignment is None:
                raise
    variant = db.get(ExperimentVariant, (item.id, assignment.variant))
    return {"experiment_id": item.id, "variant": assignment.variant, "label": variant.label}


@router.put("/experiments/{experiment_id}/observations")
def observe_experiment(experiment_id: str, body: ObservationCreate, db: DB, actor: Candidate):
    item = experiment_access(db, experiment_id, actor)
    assignment = db.get(ExperimentAssignment, (item.id, actor.id))
    if assignment is None:
        raise HTTPException(409, "Join the experiment before recording an observation.")
    if body.metric not in {item.details["primary_metric"], *item.details["guardrails"]}:
        raise HTTPException(422, "Choose a metric defined for this experiment.")
    identity = (item.id, actor.id, body.metric)
    observation = db.get(ExperimentObservation, identity)
    if observation and observation.observed != body.observed:
        raise HTTPException(409, "An observation has already been recorded for this metric.")
    if observation is None:
        db.add(
            ExperimentObservation(
                experiment_id=item.id, actor_id=actor.id, metric=body.metric, observed=body.observed
            )
        )
        record_event(
            db,
            actor,
            "experiment_observed",
            metadata={
                "experiment_id": item.id,
                "variant": assignment.variant,
                "metric": body.metric,
                "observed": body.observed,
            },
        )
        try:
            db.commit()
        except IntegrityError as error:
            db.rollback()
            existing = db.get(ExperimentObservation, identity)
            if existing is None or existing.observed != body.observed:
                raise HTTPException(
                    409, "An observation has already been recorded for this metric."
                ) from error
    return {"experiment_id": item.id, "variant": assignment.variant, **body.model_dump()}


@router.get("/experiments/{experiment_id}/results")
def experiment_results(experiment_id: str, db: DB, actor: Operator):
    item = find(db, Experiment, experiment_id, actor)
    experiment = experiment_item(db, item, actor)
    if item.kind == "offline_prompt":
        ids = item.details.get("benchmark_run_ids", [])
        runs = quality_runs(db, actor, ids) if ids else []
        return {
            "experiment": experiment,
            "benchmark_runs": [quality_summary(run) for run in runs],
            "metrics": [],
        }
    return {"experiment": experiment, "metrics": live_experiment_metrics(db, item), "benchmark_runs": []}


def live_experiment_metrics(db: Session, item: Experiment) -> list[dict[str, Any]]:
    assignments = {
        row.actor_id: row.variant
        for row in db.scalars(
            select(ExperimentAssignment).where(ExperimentAssignment.experiment_id == item.id)
        )
    }
    observations: dict[str, dict[str, bool]] = defaultdict(dict)
    for row in db.scalars(
        select(ExperimentObservation).where(ExperimentObservation.experiment_id == item.id)
    ):
        observations[row.metric][row.actor_id] = row.observed
    metrics = dict.fromkeys([item.details["primary_metric"], *item.details["guardrails"]])
    return [summarize_experiment_metric(metric, assignments, observations[metric]) for metric in metrics]


PROPOSAL_COLUMNS = {
    "title",
    "user_problem",
    "reach",
    "impact",
    "confidence",
    "effort",
    "horizon",
    "status",
    "moscow",
}


def feature_item(db: Session, item: FeatureProposal) -> dict[str, Any]:
    specification = db.get(ProductSpecification, item.id)
    return {
        **public(item),
        **item.details,
        "rice_score": rice_score(item.reach, item.impact, item.confidence, item.effort),
        "specification": specification.content if specification else None,
    }


def roadmap_data(db: Session, actor: Actor, scope: Scope) -> dict[str, Any]:
    items = (
        sample_proposals()
        if scope == "demo"
        else [feature_item(db, item) for item in all_records(db, FeatureProposal, actor)]
    )
    items.sort(key=lambda item: -(item["rice_score"] if item["rice_score"] is not None else -1))
    return {
        "scope": scope,
        "scope_label": data_label(scope),
        "items": items,
        "rice_definitions": {
            "reach": "Estimated people affected per planning period.",
            "impact": "Estimated impact per person from 0 (none) to 3 (massive).",
            "confidence": "Confidence in reach and impact estimates, expressed as a percentage from 0 to 100.",
            "effort": "Estimated person-weeks, greater than zero.",
            "formula": "Reach × Impact × (Confidence ÷ 100) ÷ Effort. All inputs are needed to calculate a score.",
        },
    }


def check_evidence(db: Session, actor: Actor, references: list[EvidenceLink]) -> None:
    for evidence in references:
        if evidence.kind == "research":
            find(db, ResearchInsight, evidence.id, actor)
        elif evidence.kind == "feedback":
            if evidence.id.startswith("session:"):
                source_id = evidence.id.removeprefix("session:")
                if (
                    db.execute(
                        candidate_feedback_statement(actor).where(Feedback.session_id == source_id)
                    ).one_or_none()
                    is None
                ):
                    raise HTTPException(422, "Select a feedback record from this workspace.")
            else:
                find(db, ProductFeedback, evidence.id, actor)
        elif evidence.kind == "benchmark":
            run_id, _, case_id = evidence.id.partition(":")
            runs = quality_runs(db, actor, [run_id])
            if not runs or (case_id and case_id not in benchmark_cases(runs[0])):
                raise HTTPException(422, "Select a recorded benchmark run or case from this workspace.")
        elif evidence.kind == "analytics" and evidence.id not in METRIC_DEFINITIONS:
            raise HTTPException(422, "Select a registered analytics metric.")
        elif evidence.kind == "experiment":
            find(db, Experiment, evidence.id, actor)


def check_dependencies(
    db: Session, actor: Actor, dependencies: list[str], feature_id: str | None = None
) -> None:
    pending = list(dependencies)
    visited: set[str] = set()
    while pending:
        dependency = pending.pop()
        if dependency == feature_id:
            raise HTTPException(422, "Feature dependencies cannot form a cycle.")
        if dependency not in visited:
            visited.add(dependency)
            item = find(db, FeatureProposal, dependency, actor)
            pending.extend(item.details.get("dependencies", []))


@router.get("/roadmap")
def roadmap(db: DB, actor: Operator, scope: Scope = "live"):
    return roadmap_data(db, actor, scope)


@router.post("/roadmap", status_code=201)
def create_proposal(body: ProposalCreate, db: DB, actor: Operator):
    check_evidence(db, actor, body.evidence)
    check_dependencies(db, actor, body.dependencies)
    data = body.model_dump(mode="json")
    details = {key: value for key, value in data.items() if key not in PROPOSAL_COLUMNS}
    item = FeatureProposal(
        workspace=namespace(actor),
        **{key: data[key] for key in PROPOSAL_COLUMNS},
        details=details,
        history=[
            audit_entry(
                "created", {"status": body.status, "horizon": body.horizon, "decision": body.decision}
            )
        ],
    )
    db.add(item)
    db.commit()
    return feature_item(db, item)


@router.patch("/roadmap/{feature_id}")
def update_proposal(feature_id: str, body: ProposalUpdate, db: DB, actor: Operator):
    item = find(db, FeatureProposal, feature_id, actor)
    if body.evidence is not None:
        check_evidence(db, actor, body.evidence)
    if body.dependencies is not None:
        check_dependencies(db, actor, body.dependencies, item.id)
    changes = body.model_dump(mode="json", exclude_unset=True)
    for key, value in changes.items():
        if value is None and key not in {"reach", "impact", "confidence", "effort"}:
            raise HTTPException(422, f"{key} may not be null.")
        if key in PROPOSAL_COLUMNS:
            setattr(item, key, value)
    if changes:
        item.details = {
            **item.details,
            **{key: value for key, value in changes.items() if key not in PROPOSAL_COLUMNS},
        }
        item.history = [*item.history, audit_entry("updated", changes)]
        db.commit()
    return feature_item(db, item)


@router.put("/roadmap/{feature_id}/specification")
def save_specification(feature_id: str, body: SpecificationContent, db: DB, actor: Operator):
    item = find(db, FeatureProposal, feature_id, actor)
    specification = db.get(ProductSpecification, item.id)
    if specification is None:
        specification = ProductSpecification(proposal_id=item.id)
        db.add(specification)
    specification.content = body.model_dump()
    item.history = [*item.history, audit_entry("specification_saved", {"title": body.title})]
    db.commit()
    return feature_item(db, item)


@router.get("/roadmap/{feature_id}/specification/export")
def export_specification(feature_id: str, db: DB, actor: Operator, scope: Scope = "live"):
    if scope == "demo":
        specification = next(
            (item["specification"] for item in sample_proposals() if item["id"] == feature_id), None
        )
    else:
        item = find(db, FeatureProposal, feature_id, actor)
        specification = feature_item(db, item)["specification"]
    if specification is None:
        raise HTTPException(404, "No specification was found for this feature.")
    return download(
        markdown_specification(specification, scope), "hirelens-feature-specification.md", "text/markdown"
    )


def quality_summary(run: Any) -> dict[str, Any]:
    return {
        "id": run.id,
        "kind": run.kind,
        "provider": run.provider,
        "model": run.payload.get("model"),
        "config": run.payload.get("config", {}),
        "created_at": utc_string(run.created_at),
        "prompts": [
            {"prompt_id": comparison.get("prompt_id"), "metrics": comparison.get("metrics", {})}
            for comparison in run.payload.get("comparisons", [])
        ],
    }


def benchmark_report_entries(runs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    entries = []
    for run in runs:
        for prompt in run["prompts"]:
            metrics = prompt["metrics"]
            measured = []
            for key, label in (
                ("mae", "MAE"),
                ("invalid_output_rate", "Invalid output rate"),
                ("evidence_failure_rate", "Evidence grounding failure rate"),
            ):
                value = metrics.get(key)
                if value is not None:
                    display = f"{value:.1%}" if key.endswith("_rate") else f"{value:.2f}"
                    measured.append(f"{label} {display}")
            provider = "Deterministic mock" if run["provider"] == "mock" else "Gemini"
            entries.append(
                report_entry(
                    f"{provider} · {prompt['prompt_id']}",
                    ", ".join(measured) or "No eligible measurements",
                    f"benchmark:{run['id']}",
                )
            )
    return entries


def experiment_report_entries(
    db: Session, actor: Actor, experiments: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    entries = []
    for experiment in experiments:
        if experiment["kind"] == "offline_prompt":
            if experiment["benchmark_run_ids"]:
                entries.extend(
                    benchmark_report_entries(
                        [
                            quality_summary(run)
                            for run in quality_runs(db, actor, experiment["benchmark_run_ids"])
                        ]
                    )
                )
            continue
        item = find(db, Experiment, experiment["id"], actor)
        for metric in live_experiment_metrics(db, item):
            if not any(arm["observed"] for arm in metric["variants"]):
                continue
            arms = [
                f"{experiment[arm['variant']]} {arm['positives']}/{arm['observed']} positive, {arm['assigned']} assigned"
                for arm in metric["variants"]
            ]
            entries.append(
                report_entry(
                    f"{experiment['name']} · {metric['metric']}",
                    ". ".join([*arms, metric["interpretation"]]),
                    f"experiment:{item.id}",
                )
            )
    return entries


def report_data(db: Session, actor: Actor, kind: ReportKind, scope: Scope) -> dict[str, Any]:
    end = utcnow().date()
    start = end - timedelta(days=6 if kind == "weekly" else 29)
    report = {
        "kind": kind,
        "title": REPORT_TITLES[kind],
        "scope": scope,
        "scope_label": data_label(scope),
        "generated_at": utc_string(utcnow()),
        "sections": [],
        "limitations": [
            "Synthetic examples illustrate the workflow."
            if scope == "demo"
            else "Recorded practice activity measures product usage. Evidence about learning requires separate research."
        ],
    }

    def section(title: str, entries: list[dict[str, Any]], empty: str) -> None:
        report["sections"].append(
            {"title": title, "entries": entries or [report_entry("Evidence status", empty)]}
        )

    if kind in {"weekly", "feature"}:
        analytics = analytics_data(db, actor, scope, start, end)
        section(
            "Product performance",
            [
                report_entry(
                    metric["label"],
                    f"{metric['value']} {metric['unit']}"
                    if metric["value"] is not None
                    else "Insufficient measured activity",
                    f"analytics:{metric['key']}",
                )
                for metric in analytics["metrics"]
            ],
            "No metrics are available.",
        )
        section(
            "Next actions",
            [
                report_entry("Recommended follow-up", entry["text"], f"analytics:{entry['evidence_id']}")
                for entry in analytics["recommendations"]
            ],
            "No follow-up met the evidence thresholds.",
        )
    if kind in {"weekly", "research", "feature"}:
        insights = research_data(db, actor, scope)["insights"]
        section(
            "Research evidence",
            [
                report_entry(item["title"], item["observation"], f"research:{item['id']}")
                for item in insights[:10]
            ],
            "No research insights are recorded.",
        )
        feedback = feedback_data(db, actor, scope)["items"]
        section(
            "Feedback",
            [
                report_entry(item["category"].capitalize(), item["text"], f"feedback:{item['id']}")
                for item in feedback[:10]
            ],
            "No feedback comments are recorded.",
        )
    if kind in {"weekly", "quality"}:
        runs = [quality_summary(run) for run in quality_runs(db, actor)] if scope == "live" else []
        section(
            "Benchmark results",
            benchmark_report_entries(runs),
            "Run a benchmark to add measured comparison results.",
        )
        report["limitations"].append(
            "Benchmark reference labels are provisional. Deterministic mock measurements describe the test harness."
        )
    if kind in {"weekly", "experiment"}:
        experiments = experiment_data(db, actor, scope)["items"]
        section(
            "Experiment decisions",
            [
                report_entry(
                    item["name"],
                    f"{item['kind']} · {item['status']} · {item['sample_size']} {'cases' if item['kind'] == 'offline_prompt' else 'assignments'}. {item['decision'] or 'Decision pending.'}",
                    f"experiment:{item['id']}",
                )
                for item in experiments[:10]
            ],
            "No experiments are recorded.",
        )
        if kind == "experiment":
            outcomes = experiment_report_entries(db, actor, experiments[:10]) if scope == "live" else []
            section("Observed outcomes", outcomes, "No observed outcomes or linked runs are available.")
    if kind in {"weekly", "feature"}:
        features = roadmap_data(db, actor, scope)["items"]
        section(
            "Prioritized features",
            [
                report_entry(
                    item["title"],
                    f"{item['status'].replace('_', ' ').capitalize()} · RICE {item['rice_score'] if item['rice_score'] is not None else 'pending inputs'}. {item['decision'] or item['user_problem']}",
                    f"feature:{item['id']}",
                )
                for item in features[:10]
            ],
            "No proposals are recorded.",
        )
    return report


@router.get("/reports")
def reports(db: DB, actor: Operator, kind: ReportKind = "weekly", scope: Scope = "live"):
    return report_data(db, actor, kind, scope)


@router.get("/reports/export")
def export_report(
    db: DB,
    actor: Operator,
    kind: ReportKind = "weekly",
    scope: Scope = "live",
    format: Literal["markdown", "csv"] = "markdown",
):
    report = report_data(db, actor, kind, scope)
    if format == "markdown":
        return download(markdown_report(report), f"hirelens-{kind}-report.md", "text/markdown")
    rows = [
        [
            report["scope_label"],
            report["generated_at"],
            section["title"],
            entry["label"],
            entry["value"],
            entry["evidence_id"],
        ]
        for section in report["sections"]
        for entry in section["entries"]
    ]
    rows.extend(
        [report["scope_label"], report["generated_at"], "Limitations", "", item, ""]
        for item in report["limitations"]
    )
    return download(
        csv_export(["scope", "generated_at", "section", "label", "value", "evidence_id"], rows),
        f"hirelens-{kind}-report.csv",
        "text/csv",
    )
