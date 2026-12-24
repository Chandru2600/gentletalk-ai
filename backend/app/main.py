"""FastAPI entry point for GentleTalk backend."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as api_router
from app.config import get_settings
from app.services.session_service import SessionStore
from app.utils.rate_limit import SlidingWindowRateLimiter


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.session_store = SessionStore(
            ttl_minutes=settings.session_ttl_minutes,
            max_sessions=settings.max_active_sessions,
        )
        app.state.rate_limiter = SlidingWindowRateLimiter(
            max_requests=settings.rate_limit_per_minute,
            window_seconds=60,
        )
        yield

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Voice-first aged-care communication simulation backend.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    app.include_router(api_router)
    return app


app = create_app()
