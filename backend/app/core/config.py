from functools import lru_cache
from typing import Annotated

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


def normalize_psycopg_url(url: str) -> str:
    """Ensure SQLAlchemy uses the psycopg v3 dialect for standard Postgres URLs."""
    raw = url.strip()
    if raw.startswith("postgres://"):
        return "postgresql+psycopg://" + raw[len("postgres://") :]
    if raw.startswith("postgresql://"):
        return "postgresql+psycopg://" + raw[len("postgresql://") :]
    return raw


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Single Seller Store API"
    api_prefix: str = "/api/v1"
    environment: str = "development"
    database_url: str = "postgresql+psycopg://store:store@localhost:5432/store"
    database_url_unpooled: str | None = None
    api_cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:5173"]
    )
    public_base_url: str = "http://localhost:5173"
    store_name: str = "Memyara"
    whatsapp_number: str = ""
    session_secret: SecretStr = SecretStr("local-only-change-before-deployment")
    session_cookie_name: str = "store_admin_session"
    session_cookie_secure: bool = False
    session_ttl_hours: int = 24
    upload_directory: str = "./uploads"
    max_upload_bytes: int = 5 * 1024 * 1024  # 5 MiB
    login_rate_limit_max: int = 10
    login_rate_limit_window_seconds: int = 300
    max_cart_items: int = 50
    max_cart_item_quantity: int = 99

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: str) -> str:
        return normalize_psycopg_url(value)

    @field_validator("database_url_unpooled")
    @classmethod
    def validate_database_url_unpooled(cls, value: str | None) -> str | None:
        if not value or not value.strip():
            return None
        return normalize_psycopg_url(value)

    @property
    def migration_database_url(self) -> str:
        """Direct (non-pooled) URL for Alembic migrations, falling back to database_url."""
        return self.database_url_unpooled or self.database_url

    @field_validator("api_cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                import json

                parsed = json.loads(raw)
                return [str(item).strip().rstrip("/") for item in parsed if str(item).strip()]
            return [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
        return [str(item).strip().rstrip("/") for item in value if str(item).strip()]

    @field_validator("whatsapp_number")
    @classmethod
    def validate_whatsapp_number(cls, value: str) -> str:
        value = value.strip()
        if value.count("+") > 1 or ("+" in value and not value.startswith("+")):
            raise ValueError("WHATSAPP_NUMBER may include a single leading country-code plus")
        if any(character not in "+- 0123456789" for character in value):
            raise ValueError("WHATSAPP_NUMBER must contain only digits and optional separators")
        normalized = value.removeprefix("+").replace(" ", "").replace("-", "")
        if normalized and not normalized.isdigit():
            raise ValueError("WHATSAPP_NUMBER must contain digits only, with country code")
        if normalized and not 8 <= len(normalized) <= 15:
            raise ValueError("WHATSAPP_NUMBER must contain 8 to 15 digits")
        return normalized


@lru_cache
def get_settings() -> Settings:
    return Settings()
