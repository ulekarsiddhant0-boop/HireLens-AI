import secrets
from dataclasses import dataclass
from uuid import UUID

from fastapi import Depends, Header, HTTPException

from .config import get_settings


@dataclass(frozen=True)
class Actor:
    id: str
    role: str
    workspace: str


def get_actor(
    authorization: str | None = Header(default=None),
    x_hirelens_visitor: str | None = Header(default=None),
) -> Actor:
    settings = get_settings()
    if authorization is not None:
        scheme, _, supplied = authorization.partition(" ")
        if scheme.lower() == "bearer" and supplied:
            for role, token in (("operator", settings.admin_token), ("candidate", settings.candidate_token)):
                if token and secrets.compare_digest(supplied.encode(), token.get_secret_value().encode()):
                    return Actor(id=f"live-{role}", role=role, workspace="live")
        raise HTTPException(401, "The access token is invalid.", headers={"WWW-Authenticate": "Bearer"})
    if not settings.demo_enabled:
        raise HTTPException(401, "An access token is required.", headers={"WWW-Authenticate": "Bearer"})
    if x_hirelens_visitor:
        try:
            visitor = str(UUID(x_hirelens_visitor))
        except ValueError as error:
            raise HTTPException(422, "Visitor identifier must be a UUID.") from error
    else:
        visitor = "local"
    return Actor(id=f"demo-{visitor}", role="operator", workspace="demo")


def require_admin(actor: Actor = Depends(get_actor)) -> Actor:
    if actor.role != "operator":
        raise HTTPException(403, "Product Intelligence requires operator access.")
    return actor
