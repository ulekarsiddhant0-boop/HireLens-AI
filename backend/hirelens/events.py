from datetime import datetime
from typing import Any
from uuid import uuid4

from sqlalchemy import JSON, DateTime, Index, String
from sqlalchemy.orm import Mapped, Session, mapped_column

from .auth import Actor
from .db import Base, utcnow


class AnalyticsEvent(Base):
    __tablename__ = "analytics_events"
    __table_args__ = (
        Index("ix_analytics_workspace_created", "workspace", "created_at"),
        Index("ix_analytics_actor_type", "actor_id", "event_type"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    actor_id: Mapped[str] = mapped_column(String(48), nullable=False)
    workspace: Mapped[str] = mapped_column(String(10), nullable=False)
    event_type: Mapped[str] = mapped_column(String(40), nullable=False)
    session_id: Mapped[str | None] = mapped_column(String(36), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)


def record_event(
    db: Session,
    actor: Actor,
    event_type: str,
    session_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    db.add(
        AnalyticsEvent(
            actor_id=actor.id,
            workspace=actor.workspace,
            event_type=event_type,
            session_id=session_id,
            payload=metadata or {},
        )
    )
