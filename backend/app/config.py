"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for GentleTalk API."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "GentleTalk API"
    app_version: str = "1.0.0"

    # AI provider settings
    ai_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    ai_timeout_seconds: float = 15.0
    allow_demo_mode: bool = True

    # Security & runtime controls
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    session_ttl_minutes: int = 30
    max_active_sessions: int = 200
    max_message_length: int = 1200
    rate_limit_per_minute: int = 45
    max_turns_per_session: int = 40
    log_level: str = "INFO"

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def is_live_ai_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip() and not self.gemini_api_key.startswith("your_"))


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
