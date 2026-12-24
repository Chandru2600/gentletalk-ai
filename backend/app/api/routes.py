"""FastAPI HTTP endpoints for GentleTalk."""

import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.character.margaret_profile import MARGARET_PROFILE, list_public_scenarios
from app.config import Settings, get_settings
from app.models.schemas import (
    EndSessionRequest,
    FeedbackResponse,
    HealthResponse,
    ModeType,
    ResetSessionRequest,
    ResumeSessionRequest,
    ScenarioInfo,
    StartSessionRequest,
    StartSessionResponse,
    TurnRequest,
    TurnResponse,
)
from app.services.ai_service import AIProvider, AIProviderError, DemoRuleProvider, GeminiProvider
from app.services.conversation_service import process_student_turn
from app.services.feedback_service import generate_session_feedback
from app.services.session_service import SessionStore, utc_now_iso
from app.utils.rate_limit import SlidingWindowRateLimiter

logger = logging.getLogger("gentletalk")
router = APIRouter(prefix="/api")

# Shared demo provider instance (stateless)
_demo_provider = DemoRuleProvider()


def get_session_store(request: Request) -> SessionStore:
    return request.app.state.session_store


def get_rate_limiter(request: Request) -> SlidingWindowRateLimiter:
    return request.app.state.rate_limiter


def _resolve_provider(settings: Settings, requested_mode: ModeType | None) -> tuple[AIProvider, ModeType]:
    """Select Live Gemini provider or explicitly requested Local Demo Mode.

    Never silently substitutes demo responses when 'live' mode is requested.
    """
    if requested_mode == "demo":
        if not settings.allow_demo_mode:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error_code": "demo_disabled",
                    "message": "Local Demo Mode is disabled on this server.",
                    "retryable": False,
                    "demo_available": False,
                },
            )
        return _demo_provider, "demo"

    if requested_mode == "live":
        try:
            return GeminiProvider(settings), "live"
        except AIProviderError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "error_code": exc.error_code,
                    "message": exc.message,
                    "retryable": exc.retryable,
                    "demo_available": settings.allow_demo_mode,
                },
            ) from exc

    # Default selection when mode omitted
    if settings.is_live_ai_configured:
        return GeminiProvider(settings), "live"
    if settings.allow_demo_mode:
        return _demo_provider, "demo"
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "error_code": "missing_api_key",
            "message": "GEMINI_API_KEY is missing and demo mode is disabled.",
            "retryable": False,
            "demo_available": False,
        },
    )


def _check_rate_limit(request: Request, limiter: SlidingWindowRateLimiter) -> None:
    client_host = request.client.host if request.client else "unknown"
    if not limiter.allow(client_host):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "error_code": "client_rate_limited",
                "message": "Too many requests in a short window. Please wait a few seconds and try again.",
                "retryable": True,
                "demo_available": False,
            },
        )


@router.get("/health", response_model=HealthResponse)
async def health(
    settings: Settings = Depends(get_settings),
    store: SessionStore = Depends(get_session_store),
) -> HealthResponse:
    default_mode: ModeType = "live" if settings.is_live_ai_configured else "demo"
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        version=settings.app_version,
        live_ai_configured=settings.is_live_ai_configured,
        demo_mode_allowed=settings.allow_demo_mode,
        active_model=settings.gemini_model,
        default_mode=default_mode,
        active_sessions=store.count(),
    )


@router.get("/scenarios", response_model=List[ScenarioInfo])
async def get_scenarios() -> List[ScenarioInfo]:
    return [ScenarioInfo(**item) for item in list_public_scenarios()]


@router.post("/session/start", response_model=StartSessionResponse)
async def start_session(
    payload: StartSessionRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    store: SessionStore = Depends(get_session_store),
    limiter: SlidingWindowRateLimiter = Depends(get_rate_limiter),
) -> StartSessionResponse:
    _check_rate_limit(request, limiter)
    provider, mode = _resolve_provider(settings, payload.mode)
    session = store.create(
        scenario_id=payload.scenario_id,
        mode=mode,
        model_name=provider.name,
    )
    logger.info("session_started mode=%s scenario=%s", mode, session.scenario.id)
    return StartSessionResponse(
        session_id=session.session_id,
        mode=mode,
        model_name=provider.name,
        scenario_id=session.scenario.id,
        opening_message=str(MARGARET_PROFILE["opening_line"]),
        voice_role="margaret",
        timestamp=utc_now_iso(),
        disclaimer=(
            "Fictional training simulation — no real student or resident data is used or stored permanently."
        ),
    )


@router.post("/session/turn", response_model=TurnResponse)
async def session_turn(
    payload: TurnRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    store: SessionStore = Depends(get_session_store),
    limiter: SlidingWindowRateLimiter = Depends(get_rate_limiter),
) -> TurnResponse:
    _check_rate_limit(request, limiter)

    if len(payload.message) > settings.max_message_length:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_code": "message_too_long",
                "message": f"Please keep messages under {settings.max_message_length} characters.",
                "retryable": False,
                "demo_available": False,
            },
        )

    session = store.get(payload.session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error_code": "session_not_found",
                "message": "This practice session has expired or was reset. Please start a new session.",
                "retryable": False,
                "demo_available": False,
            },
        )

    if session.status == "ended":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "session_ended",
                "message": "This session has already ended.",
                "retryable": False,
                "demo_available": False,
            },
        )

    if session.status in {"safety_paused", "urgent_support"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "session_safety_paused",
                "message": "Simulation is paused for student support. Resume explicitly or end the session.",
                "retryable": False,
                "demo_available": False,
            },
        )

    if session.student_turns >= settings.max_turns_per_session:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error_code": "turn_limit_reached",
                "message": "You have reached the maximum number of turns for this practice session. Please end the session for feedback.",
                "retryable": False,
                "demo_available": False,
            },
        )

    # Respect session's active mode unless user explicitly switched
    target_mode: ModeType = payload.mode or session.mode
    provider, resolved_mode = _resolve_provider(settings, target_mode)
    session.mode = resolved_mode
    session.model_name = provider.name

    try:
        response = await process_student_turn(
            session=session,
            provider=provider,
            mode=resolved_mode,
            student_message=payload.message,
            request_id=payload.request_id,
        )
        # Never log raw conversation text by default for privacy
        logger.info(
            "turn_processed mode=%s state=%s safety=%s latency_ms=%d turns=%d",
            resolved_mode,
            response.state,
            response.safety.action,
            response.latency_ms,
            response.turn_count,
        )
        return response
    except AIProviderError as exc:
        logger.warning("ai_provider_failure code=%s retryable=%s", exc.error_code, exc.retryable)
        http_status = status.HTTP_429_TOO_MANY_REQUESTS if exc.error_code == "rate_limited" else status.HTTP_502_BAD_GATEWAY
        if exc.error_code == "api_timeout":
            http_status = status.HTTP_504_GATEWAY_TIMEOUT
        raise HTTPException(
            status_code=http_status,
            detail={
                "error_code": exc.error_code,
                "message": exc.message,
                "retryable": exc.retryable,
                "demo_available": settings.allow_demo_mode and resolved_mode == "live",
            },
        ) from exc


@router.post("/session/resume")
async def resume_after_safety_pause(
    payload: ResumeSessionRequest,
    store: SessionStore = Depends(get_session_store),
) -> dict:
    session = store.get(payload.session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "session_not_found", "message": "Session not found.", "retryable": False},
        )
    if session.status == "ended":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"error_code": "session_ended", "message": "Session has already ended.", "retryable": False},
        )
    session.status = "active"
    session.state["safety_status"] = "clear"
    return {"session_id": session.session_id, "state": "active"}


@router.post("/session/end", response_model=FeedbackResponse)
async def end_session(
    payload: EndSessionRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    store: SessionStore = Depends(get_session_store),
    limiter: SlidingWindowRateLimiter = Depends(get_rate_limiter),
) -> FeedbackResponse:
    _check_rate_limit(request, limiter)
    session = store.get(payload.session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "session_not_found", "message": "Session expired or not found.", "retryable": False},
        )

    provider, resolved_mode = _resolve_provider(settings, session.mode)
    try:
        feedback = await generate_session_feedback(
            session=session,
            provider=provider,
            mode=resolved_mode,
            duration_seconds=payload.duration_seconds,
        )
        logger.info("session_ended mode=%s outcome=%s turns=%d", resolved_mode, feedback.outcome_type, feedback.student_turns)
        return feedback
    except AIProviderError as exc:
        logger.warning("feedback_provider_failure code=%s", exc.error_code)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "error_code": exc.error_code,
                "message": exc.message,
                "retryable": exc.retryable,
                "demo_available": settings.allow_demo_mode and resolved_mode == "live",
            },
        ) from exc


@router.post("/session/reset")
async def reset_session(
    payload: ResetSessionRequest,
    store: SessionStore = Depends(get_session_store),
) -> dict:
    deleted = store.delete(payload.session_id)
    return {"cleared": deleted}
