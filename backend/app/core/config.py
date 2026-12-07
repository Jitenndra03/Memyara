from functools import lru_cache

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Single Seller Store API"
    api_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://store:store@localhost:5432/store"
    api_cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])
    public_base_url: str = "http://localhost:5173"
    store_name: str = "Your Store"
    whatsapp_number: str = ""
    session_secret: SecretStr = SecretStr("local-only-change-before-deployment")
    upload_directory: str = "./uploads"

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
