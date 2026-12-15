"""
Application settings.

Values are read from environment variables or the `backend/.env` file.
Keeping configuration out of the code means the same code runs on your
laptop, a test server and production. Only the .env file changes.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "sqlite:///./propintel.db"
    jwt_secret: str = "dev-only-insecure-secret-change-me"
    jwt_expire_hours: int = 12
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-opus-5-5"
    reports_dir: str = "./data/reports"

    # Which price data the analytics and the valuation model use (I9: never mix the two):
    #   "synthetic" = the demonstration dataset only (default; real imports are stored but kept aside)
    #   "real"      = imported real data only (switch only once there is enough licensed data, Stage 3)
    analytics_data: str = "synthetic"

    # Demo account passwords. The defaults are for a local copy only; an online copy must set its own.
    demo_admin_password: str = "Admin@Demo2026"
    demo_investor_password: str = "Investor@Demo2026"
    demo_free_password: str = "Free@Demo2026"

    # Integrity labels shown to users whenever demo data is involved.
    demo_data_notice: str = (
        "DEMONSTRATION ESTIMATE: based on synthetic sample data, not real Ahmedabad "
        "market transactions. Not a statutory valuation."
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def llm_enabled(self) -> bool:
        return bool(self.anthropic_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
