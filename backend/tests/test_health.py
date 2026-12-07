import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_liveness() -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_public_storefront_configuration_does_not_expose_secrets() -> None:
    response = client.get("/api/v1/storefront/config")

    assert response.status_code == 200
    assert set(response.json()) == {"store_name", "whatsapp_number", "public_base_url"}
    assert "session_secret" not in response.json()


def test_whatsapp_number_normalizes_international_separators() -> None:
    settings = Settings(whatsapp_number="+91 98765-43210")

    assert settings.whatsapp_number == "919876543210"


def test_whatsapp_number_rejects_non_numeric_values() -> None:
    with pytest.raises(ValidationError):
        Settings(whatsapp_number="91-call-me")
