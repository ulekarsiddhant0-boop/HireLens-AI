import logging
from collections import defaultdict
from threading import Lock
from time import monotonic
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .candidate_routes import router as candidate_router
from .config import get_settings
from .db import engine_for
from .product_routes import router as product_router
from .quality_routes import router as quality_router

logger = logging.getLogger("hirelens")
MAX_BODY_BYTES = 256 * 1024


class BoundedRequestBody:
    def __init__(self, app, limit: int):
        self.app = app
        self.limit = limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"POST", "PUT", "PATCH"}:
            await self.app(scope, receive, send)
            return
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body.extend(message.get("body", b""))
            if len(body) > self.limit:
                response = JSONResponse({"detail": "The request is too large."}, status_code=413)
                await response(scope, receive, send)
                return
            if not message.get("more_body", False):
                break

        delivered = False

        async def bounded_receive():
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, bounded_receive, send)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="HireLens AI",
        version="1.0.0",
        description="Evidence-driven interview practice and product intelligence.",
    )
    counts: dict[str, int] = defaultdict(int)
    count_lock = Lock()
    window = int(monotonic() // 60)
    app.add_middleware(BoundedRequestBody, limit=MAX_BODY_BYTES)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "X-HireLens-Visitor"],
    )

    @app.middleware("http")
    async def observe_and_limit(request: Request, call_next):
        nonlocal window
        request_id = uuid4().hex
        started = monotonic()
        source = request.client.host if request.client else "unknown"
        if request.url.path.startswith("/api") and request.method != "OPTIONS":
            with count_lock:
                current = int(started // 60)
                if current != window:
                    counts.clear()
                    window = current
                if source in counts or len(counts) < 8192:
                    counts[source] += 1
                over_limit = (
                    counts.get(source, settings.requests_per_minute + 1) > settings.requests_per_minute
                )
            if over_limit:
                return JSONResponse(
                    {"detail": "Too many requests. Wait a minute and try again."},
                    status_code=429,
                    headers={"Retry-After": "60", "X-Request-ID": request_id},
                )
        try:
            response = await call_next(request)
        except Exception as error:
            logger.error("request_failed request_id=%s error_type=%s", request_id, type(error).__name__)
            response = JSONResponse({"detail": "An unexpected server error occurred."}, status_code=500)
        response.headers["X-Request-ID"] = request_id
        if request.url.path.startswith("/api"):
            response.headers["Cache-Control"] = "no-store"
            logger.info(
                "request request_id=%s method=%s status=%d duration_ms=%.1f",
                request_id,
                request.method,
                response.status_code,
                (monotonic() - started) * 1000,
            )
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_request: Request, error: RequestValidationError):
        fields = [
            {"location": [str(part) for part in item["loc"]], "type": item["type"]} for item in error.errors()
        ]
        return JSONResponse({"detail": "Check the submitted fields.", "fields": fields}, status_code=422)

    @app.get("/api/health", tags=["service"])
    def health():
        with engine_for(settings.database_url).connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok"}

    @app.get("/api/config", tags=["service"])
    def config():
        key = settings.gemini_api_key
        return {
            "demo_enabled": settings.demo_enabled,
            "gemini_available": bool(key and key.get_secret_value()),
            "gemini_model": settings.gemini_model,
        }

    for router in (candidate_router, quality_router, product_router):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
