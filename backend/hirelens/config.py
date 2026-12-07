from functools import lru_cache

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="HIRELENS_", env_file=".env", env_ignore_empty=True, extra="ignore"
    )

    database_url: str = "sqlite:///./hirelens.db"
    demo_enabled: bool = True
    allowed_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    allowed_hosts: list[str] = ["localhost", "127.0.0.1", "testserver", "backend"]
    candidate_token: SecretStr | None = None
    admin_token: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_input_per_million: float | None = Field(default=None, ge=0)
    gemini_output_per_million: float | None = Field(default=None, ge=0)
    ai_timeout_seconds: float = Field(default=20, gt=0, le=90)
    requests_per_minute: int = Field(default=180, ge=10)

    @model_validator(mode="after")
    def check_tokens(self) -> "Settings":
        secrets = [token.get_secret_value() for token in (self.candidate_token, self.admin_token) if token]
        if any(len(value) < 24 for value in secrets) or len(secrets) != len(set(secrets)):
            raise ValueError("Configured access tokens must be distinct and at least 24 characters.")
        if not self.demo_enabled and len(secrets) != 2:
            raise ValueError("Candidate and operator tokens are required when local demo access is disabled.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
