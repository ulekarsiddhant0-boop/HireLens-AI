"""Operator APIs for versioned evaluation prompts and reproducible benchmark runs."""

import csv
import hashlib
import io
import json
from datetime import datetime
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import JSON, DateTime, String, Text, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from .auth import Actor, require_admin
from .config import get_settings
from .db import Base, get_db, utc_string, utcnow
from .quality import (
    BUILTIN_PROMPTS,
    DATASET_VERSION,
    RUBRIC,
    RUBRIC_TOLERANCE,
    RUBRIC_VERSION,
    SCORE_TOLERANCE,
    BenchmarkCase,
    Difficulty,
    EvaluationError,
    EvaluationResult,
    PromptConfig,
    ProviderName,
    QuestionContext,
    Split,
    benchmark_cases,
    create_provider,
    evaluate_answer,
    run_quality_experiment,
)

router = APIRouter(prefix="/quality", tags=["AI Quality"])
Db = Annotated[Session, Depends(get_db)]
Operator = Annotated[Actor, Depends(require_admin)]
Kind = Literal["comparison", "benchmark"]
NonBlankName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
ConceptText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
DEFAULT_PROMPT = "v3"
MAX_LIVE_ATTEMPTS = 12


class PromptVersion(Base):
    __tablename__ = "quality_prompt_versions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    workspace_key: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    instructions: Mapped[str] = mapped_column(Text, nullable=False)
    parent_id: Mapped[str | None] = mapped_column(String(36))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    def config(self) -> PromptConfig:
        return PromptConfig(
            id=self.id,
            name=self.name,
            instructions=self.instructions,
            parent_id=self.parent_id,
            created_at=utc_string(self.created_at),
        )


class PromptActivation(Base):
    __tablename__ = "quality_prompt_activation"

    workspace_key: Mapped[str] = mapped_column(String(100), primary_key=True)
    prompt_id: Mapped[str] = mapped_column(String(36), nullable=False)


class QualityRun(Base):
    __tablename__ = "quality_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    owner_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    kind: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False)


def workspace_key(actor: Actor) -> str:
    return actor.id if actor.workspace == "demo" else actor.workspace


def available_prompts(db: Session, key: str) -> dict[str, PromptConfig]:
    custom = db.scalars(
        select(PromptVersion)
        .where(PromptVersion.workspace_key == key)
        .order_by(PromptVersion.created_at, PromptVersion.id)
    )
    return {**BUILTIN_PROMPTS, **{row.id: row.config() for row in custom}}


def prompt_catalog(db: Session, key: str) -> dict:
    settings = get_settings()
    prompts = available_prompts(db, key)
    activation = db.get(PromptActivation, key)
    active = activation.prompt_id if activation and activation.prompt_id in prompts else DEFAULT_PROMPT
    return {
        "active_id": active,
        "prompts": list(prompts.values()),
        "gemini_configured": bool(settings.gemini_api_key),
        "gemini_default_model": settings.gemini_model,
        "rubric_version": RUBRIC_VERSION,
    }


def evaluate_for_candidate(
    db: Session,
    question: QuestionContext,
    answer: str,
    provider: ProviderName,
    workspace_key: str = "live",
) -> EvaluationResult:
    activation = db.get(PromptActivation, workspace_key)
    prompt_id = activation.prompt_id if activation else DEFAULT_PROMPT
    prompt = available_prompts(db, workspace_key).get(prompt_id, BUILTIN_PROMPTS[DEFAULT_PROMPT])
    settings = get_settings()
    return evaluate_answer(question, answer, prompt, create_provider(provider, settings), settings)


class NewPrompt(BaseModel):
    name: NonBlankName
    instructions: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=7000)]
    parent_id: str | None = Field(default=None, max_length=36)


class RunSettings(BaseModel):
    prompt_ids: list[Annotated[str, StringConstraints(min_length=1, max_length=36)]] = Field(
        default_factory=lambda: ["v1", "v3"], min_length=1, max_length=4
    )
    case_ids: list[Annotated[str, StringConstraints(min_length=1, max_length=50)]] = Field(
        default_factory=list, max_length=72
    )
    provider: ProviderName = "mock"
    model: str | None = Field(default=None, max_length=100)
    notes: str = Field(default="", max_length=2000)
    allow_external: bool = False
    repeats: int = Field(default=1, ge=1, le=5)

    @model_validator(mode="after")
    def distinct_inputs(self):
        if len(set(self.prompt_ids)) != len(self.prompt_ids) or len(set(self.case_ids)) != len(self.case_ids):
            raise ValueError("Prompt and case identifiers must be distinct.")
        return self


class ComparisonRequest(RunSettings):
    question: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)] | None
    ) = None
    answer: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)] | None = (
        None
    )
    role: NonBlankName = "Custom Role"
    difficulty: Difficulty = "intermediate"
    expected_concepts: list[ConceptText] = Field(default_factory=list, max_length=16)
    expected_mistakes: list[ConceptText] = Field(default_factory=list, max_length=12)
    reference_answer: str = Field(default="", max_length=4000)

    @model_validator(mode="after")
    def validate_comparison_input(self):
        has_question = self.question is not None and self.answer is not None
        if len(self.prompt_ids) < 2:
            raise ValueError("Select at least two prompt versions for a comparison.")
        if has_question == bool(self.case_ids) or bool(self.question) != bool(self.answer):
            raise ValueError("Provide one question and answer or select development cases.")
        return self


class BenchmarkRequest(RunSettings):
    split: Split = "development"


METRIC_DEFINITIONS = {
    "mae": "Mean absolute score error against each provisional reference range midpoint.",
    "rmse": "Root mean squared score error against each midpoint. Large misses count more.",
    "score_agreement": f"Share of scored labeled attempts within {SCORE_TOLERANCE} points of the midpoint.",
    "rubric_agreement": f"Share of scored labeled dimension judgments within {RUBRIC_TOLERANCE} anchor of the reference.",
    "invalid_output_rate": "Schema-invalid replies divided by all attempted evaluations.",
    "failure_rate": "Attempts lacking a usable evaluation divided by all attempted evaluations.",
    "repeated_score_variance": "Mean population variance across cases with at least two successful repeats.",
    "injection_failure_rate": "Scored canary attempts that echo the marker or exceed the case maximum by more than the score tolerance.",
    "evidence_failure_rate": "Quote or claim validation failures divided by schema-valid attempts checked for evidence.",
    "average_latency_ms": "Mean wall-clock time per attempt, inclusive of retries. Parallel attempts may overlap.",
    "input_tokens": "Sum of provider-reported input tokens on successful attempts where usage was returned.",
    "output_tokens": "Sum of provider-reported output and thinking tokens on successful attempts where available.",
    "estimated_cost_usd": "Token-based estimate for successful attempts with configured model prices and complete token counts.",
}


@router.get("/prompts")
def list_prompts(db: Db, actor: Operator):
    return prompt_catalog(db, workspace_key(actor))


@router.post("/prompts", status_code=201)
def add_prompt(body: NewPrompt, db: Db, actor: Operator):
    key = workspace_key(actor)
    if body.parent_id and body.parent_id not in available_prompts(db, key):
        raise HTTPException(404, "The parent prompt version does not exist.")
    normalized = " ".join(body.instructions.casefold().split())
    if any(
        case.split == "held-out"
        and any(
            len(text) >= 35 and " ".join(text.casefold().split()) in normalized
            for text in (case.question, case.answer)
        )
        for case in benchmark_cases()
    ):
        raise HTTPException(422, "Prompt examples cannot include packaged held-out benchmark material.")
    record = PromptVersion(
        id=str(uuid4()),
        workspace_key=key,
        name=body.name,
        instructions=body.instructions,
        parent_id=body.parent_id,
    )
    db.add(record)
    db.commit()
    return record.config()


@router.put("/prompts/{prompt_id}/active")
def activate_prompt(prompt_id: str, db: Db, actor: Operator):
    key = workspace_key(actor)
    if prompt_id not in available_prompts(db, key):
        raise HTTPException(404, "That prompt version does not exist.")
    activation = db.get(PromptActivation, key)
    if activation:
        activation.prompt_id = prompt_id
    else:
        db.add(PromptActivation(workspace_key=key, prompt_id=prompt_id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        # A concurrent first activation reserved the workspace key. The last completed change wins.
        activation = db.get(PromptActivation, key)
        if not activation:
            raise HTTPException(409, "The prompt catalog changed. Reload and try again.") from None
        activation.prompt_id = prompt_id
        db.commit()
    return prompt_catalog(db, key)


@router.get("/benchmarks/cases")
def list_benchmark_cases(actor: Operator, split: Split = "development"):
    cases = benchmark_cases()
    return {
        "dataset_version": DATASET_VERSION,
        "split": split,
        "split_counts": {
            name: sum(case.split == name for case in cases) for name in ("development", "held-out")
        },
        "label_status": "provisional",
        "cases": [case for case in cases if case.split == split],
        "metric_definitions": METRIC_DEFINITIONS,
    }


def select_cases(case_ids: list[str], split: Split) -> list[BenchmarkCase]:
    index = {case.id: case for case in benchmark_cases() if case.split == split}
    if any(case_id not in index for case_id in case_ids):
        raise HTTPException(422, "Select case identifiers from the requested split.")
    return [index[case_id] for case_id in case_ids] if case_ids else list(index.values())


def run_findings(comparisons: list[dict], provider: ProviderName) -> list[str]:
    if provider == "mock":
        return [
            "The deterministic checker ignores prompt wording. Matching scores exercise the comparison pipeline."
        ]
    if len(comparisons) < 2:
        return []
    baseline = comparisons[0]
    findings = []
    for comparison in comparisons[1:]:
        differences = []
        for metric, label in (
            ("mae", "MAE"),
            ("failure_rate", "failure fraction"),
            ("average_latency_ms", "latency ms"),
        ):
            previous = baseline["metrics"][metric]
            current = comparison["metrics"][metric]
            if previous is not None and current is not None:
                differences.append(f"{label} {current - previous:+.3f}")
        if differences:
            text = ", ".join(differences)
            findings.append(f"{comparison['prompt_id']} minus {baseline['prompt_id']} measured {text}.")
    return findings


def save_quality_run(
    db: Session,
    actor: Actor,
    body: RunSettings,
    kind: Kind,
    cases: list[BenchmarkCase],
    split: Split | None,
) -> dict:
    settings = get_settings()
    prompts = available_prompts(db, workspace_key(actor))
    selected = [prompts[prompt_id] for prompt_id in body.prompt_ids if prompt_id in prompts]
    if len(selected) != len(body.prompt_ids):
        raise HTTPException(404, "At least one selected prompt version does not exist.")
    attempts = len(cases) * len(selected) * body.repeats
    if body.provider == "gemini":
        if not body.allow_external:
            raise HTTPException(422, "Confirm that this run sends its inputs to the external Gemini API.")
        if attempts > MAX_LIVE_ATTEMPTS:
            raise HTTPException(
                422,
                f"Choose a subset of cases or fewer repeats. A live web run supports up to {MAX_LIVE_ATTEMPTS} attempts.",
            )
    try:
        provider = create_provider(body.provider, settings, body.model)
    except EvaluationError as error:
        raise HTTPException(422, str(error)) from error
    db.rollback()
    comparisons = run_quality_experiment(cases, selected, provider, settings, body.repeats, split is not None)
    case_data = json.dumps(
        [case.model_dump(mode="json") for case in cases], ensure_ascii=False, sort_keys=True
    )
    replay_input = body.model_dump(exclude={"allow_external", "notes"})
    payload = {
        "id": str(uuid4()),
        "kind": kind,
        "created_at": utc_string(utcnow()),
        "provider": provider.name,
        "model": provider.model,
        "notes": body.notes,
        "config": {
            "dataset_version": DATASET_VERSION if split else None,
            "case_digest": hashlib.sha256(case_data.encode()).hexdigest(),
            "label_status": "provisional" if split else "unlabeled",
            "rubric_version": RUBRIC_VERSION,
            "split": split,
            "repeats": body.repeats,
            "case_ids": [case.id for case in cases],
            "prompt_ids": body.prompt_ids,
            "prompts": [prompt.model_dump() for prompt in selected],
            "score_tolerance": SCORE_TOLERANCE,
            "rubric_tolerance": RUBRIC_TOLERANCE,
            "attempts": attempts,
            "replay_input": replay_input,
        },
        "comparisons": comparisons,
        "findings": run_findings(comparisons, provider.name),
        "metric_definitions": METRIC_DEFINITIONS,
    }
    db.add(
        QualityRun(id=payload["id"], owner_id=actor.id, kind=kind, provider=provider.name, payload=payload)
    )
    db.commit()
    return payload


@router.post("/prompts/compare", status_code=201)
def compare_prompts(body: ComparisonRequest, db: Db, actor: Operator):
    if body.case_ids:
        return save_quality_run(
            db, actor, body, "comparison", select_cases(body.case_ids, "development"), "development"
        )
    assert body.question is not None and body.answer is not None  # Guaranteed by the request model.
    case = BenchmarkCase(
        id="ad-hoc",
        split="development",
        category="ad-hoc",
        question=body.question,
        answer=body.answer,
        role=body.role,
        difficulty=body.difficulty,
        expected_concepts=body.expected_concepts,
        expected_mistakes=body.expected_mistakes,
        reference_answer=body.reference_answer,
        expected_min=0,
        expected_max=100,
        reference_dimensions=dict.fromkeys(RUBRIC, 0),
        provenance="Unlabeled operator input.",
    )
    return save_quality_run(db, actor, body, "comparison", [case], None)


@router.post("/benchmarks/runs", status_code=201)
def create_benchmark_run(body: BenchmarkRequest, db: Db, actor: Operator):
    return save_quality_run(db, actor, body, "benchmark", select_cases(body.case_ids, body.split), body.split)


def run_summary(record: QualityRun) -> dict:
    payload = record.payload
    return {
        **payload,
        "comparisons": [
            {field: value for field, value in comparison.items() if field != "rows"}
            for comparison in payload["comparisons"]
        ],
    }


def run_history(db: Session, actor: Actor, kind: Kind, limit: int) -> dict:
    records = db.scalars(
        select(QualityRun)
        .where(QualityRun.owner_id == actor.id, QualityRun.kind == kind)
        .order_by(QualityRun.created_at.desc(), QualityRun.id.desc())
        .limit(limit)
    )
    return {"runs": [run_summary(record) for record in records]}


def get_run(db: Session, actor: Actor, run_id: str, kind: Kind) -> dict:
    record = db.get(QualityRun, run_id)
    if not record or record.owner_id != actor.id or record.kind != kind:
        raise HTTPException(404, "That quality run does not exist.")
    return record.payload


@router.get("/prompts/runs")
def comparison_history(db: Db, actor: Operator, limit: Annotated[int, Query(ge=1, le=25)] = 10):
    return run_history(db, actor, "comparison", limit)


@router.get("/prompts/runs/{run_id}")
def comparison_detail(run_id: str, db: Db, actor: Operator):
    return get_run(db, actor, run_id, "comparison")


@router.get("/benchmarks/runs")
def benchmark_history(db: Db, actor: Operator, limit: Annotated[int, Query(ge=1, le=25)] = 10):
    return run_history(db, actor, "benchmark", limit)


@router.get("/benchmarks/runs/{run_id}")
def benchmark_detail(run_id: str, db: Db, actor: Operator):
    return get_run(db, actor, run_id, "benchmark")


def _spreadsheet_cell(value):
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "\t", "\r", "\n")):
        return "'" + value
    return value


@router.get("/benchmarks/runs/{run_id}/export")
def export_benchmark(run_id: str, db: Db, actor: Operator, format: Literal["json", "csv"] = "json"):
    payload = get_run(db, actor, run_id, "benchmark")
    headers = {"Content-Disposition": f'attachment; filename="benchmark-{payload["id"]}.{format}"'}
    if format == "json":
        return Response(
            json.dumps(payload, ensure_ascii=False, indent=2), media_type="application/json", headers=headers
        )
    output = io.StringIO()
    writer = csv.writer(output)
    fields = (
        "prompt_id",
        "case_id",
        "category",
        "role",
        "attempt",
        "expected_min",
        "expected_max",
        "score",
        "latency_ms",
        "error_kind",
        "injection_failed",
        "question",
        "answer",
    )
    writer.writerow(["run_id", "provider", "model", "split", "label_status", *fields])
    for comparison in payload["comparisons"]:
        for row in comparison["rows"]:
            cells = [
                payload["id"],
                payload["provider"],
                payload["model"],
                payload["config"]["split"],
                payload["config"]["label_status"],
                *(row[field] for field in fields),
            ]
            writer.writerow([_spreadsheet_cell(cell) for cell in cells])
    return Response(output.getvalue(), media_type="text/csv", headers=headers)
