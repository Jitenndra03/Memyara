import uuid
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.services.auth import login_rate_limiter
from app.services.seed import DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, seed_demo_data

VALID_PNG_1X1 = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)


@pytest.fixture()
def test_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
    db_path = tmp_path / "test.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir()
    monkeypatch.setenv("UPLOAD_DIRECTORY", str(upload_dir))
    get_settings.cache_clear()
    login_rate_limiter.reset()

    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _rec):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)

    with factory() as db:
        seed_demo_data(db)

    def _override_db() -> Generator[Session, None, None]:
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_db
    with TestClient(app) as client:
        yield client, factory
    app.dependency_overrides.clear()
    get_settings.cache_clear()
    engine.dispose()


def _login(client: TestClient) -> str:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": DEMO_ADMIN_EMAIL, "password": DEMO_ADMIN_PASSWORD},
    )
    assert resp.status_code == 200
    return resp.json()["csrf_token"]


def test_public_catalogue_filters_and_hides_drafts(test_env) -> None:
    client, _ = test_env

    cats = client.get("/api/v1/categories")
    assert cats.status_code == 200
    assert len(cats.json()) == 4

    listing = client.get("/api/v1/products?sort=price_asc")
    assert listing.status_code == 200
    data = listing.json()
    assert data["total"] == 10  # Draft product excluded
    prices = [p["price_paise"] for p in data["items"]]
    assert prices == sorted(prices)

    draft = client.get("/api/v1/products/unpublished-draft-bowl")
    assert draft.status_code == 404

    detail = client.get("/api/v1/products/stoneware-pour-over-carafe")
    assert detail.status_code == 200
    assert len(detail.json()["images"]) >= 1


def test_cart_validation_states(test_env) -> None:
    client, _ = test_env
    items = client.get("/api/v1/products?page_size=50").json()["items"]
    by_slug = {p["slug"]: p for p in items}
    carafe = by_slug["stoneware-pour-over-carafe"]
    napkins = by_slug["handloom-linen-napkin-set"]
    mugs = by_slug["fluted-clay-mug-pair"]

    # Valid available
    ok = client.post(
        "/api/v1/cart/validate",
        json={"items": [{"product_id": carafe["id"], "quantity": 2, "expected_price_paise": carafe["price_paise"]}]},
    )
    assert ok.status_code == 200
    assert ok.json()["valid"] is True
    assert ok.json()["total_paise"] == carafe["price_paise"] * 2

    # Price changed
    pc = client.post(
        "/api/v1/cart/validate",
        json={"items": [{"product_id": carafe["id"], "quantity": 1, "expected_price_paise": 100}]},
    )
    assert pc.json()["has_changes"] is True
    assert pc.json()["items"][0]["status"] == "price_changed"

    # Out of stock and insufficient stock
    mixed = client.post(
        "/api/v1/cart/validate",
        json={
            "items": [
                {"product_id": napkins["id"], "quantity": 1},
                {"product_id": mugs["id"], "quantity": 9},
                {"product_id": str(uuid.uuid4()), "quantity": 1},
            ]
        },
    )
    statuses = [i["status"] for i in mixed.json()["items"]]
    assert statuses == ["out_of_stock", "stock_changed", "unavailable"]
    assert mixed.json()["valid"] is False

    # Duplicate product_id rejected
    dup = client.post(
        "/api/v1/cart/validate",
        json={"items": [{"product_id": carafe["id"], "quantity": 1}, {"product_id": carafe["id"], "quantity": 2}]},
    )
    assert dup.status_code == 422


def test_admin_auth_and_csrf_enforced(test_env) -> None:
    client, _ = test_env

    assert client.get("/api/v1/admin/overview").status_code == 401
    assert client.get("/api/v1/admin/products").status_code == 401

    bad = client.post("/api/v1/auth/login", json={"email": DEMO_ADMIN_EMAIL, "password": "wrong"})
    assert bad.status_code == 401

    csrf = _login(client)
    assert client.get("/api/v1/admin/overview").status_code == 200

    # Mutation without CSRF rejected
    no_csrf = client.post("/api/v1/admin/categories", json={"name": "Test Cat"})
    assert no_csrf.status_code == 403

    # With CSRF succeeds
    created = client.post(
        "/api/v1/admin/categories",
        json={"name": "Test Cat"},
        headers={"X-CSRF-Token": csrf},
    )
    assert created.status_code == 201
    cat_id = created.json()["id"]

    # Clean delete succeeds when unused
    deleted = client.delete(f"/api/v1/admin/categories/{cat_id}", headers={"X-CSRF-Token": csrf})
    assert deleted.status_code == 200

    # Logout revokes session
    assert client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf}).status_code == 200
    assert client.get("/api/v1/admin/overview").status_code == 401


def test_inventory_adjustment_atomicity_and_idempotency(test_env) -> None:
    client, _ = test_env
    csrf = _login(client)

    products = client.get("/api/v1/admin/products?page_size=50").json()["items"]
    mugs = next(p for p in products if p["slug"] == "fluted-clay-mug-pair")
    assert mugs["stock_quantity"] == 3

    # Cannot go negative
    neg = client.post(
        "/api/v1/admin/inventory/adjustments",
        json={
            "product_id": mugs["id"],
            "change_amount": -5,
            "reason": "Too many deducted",
            "request_key": str(uuid.uuid4()),
        },
        headers={"X-CSRF-Token": csrf},
    )
    assert neg.status_code == 409

    # Valid adjustment + idempotent replay
    req_key = str(uuid.uuid4())
    payload = {
        "product_id": mugs["id"],
        "change_amount": 4,
        "reason": "Kiln batch restock",
        "request_key": req_key,
    }
    first = client.post("/api/v1/admin/inventory/adjustments", json=payload, headers={"X-CSRF-Token": csrf})
    assert first.status_code == 200
    assert first.json()["stock_quantity"] == 7
    assert first.json()["movement"]["previous_quantity"] == 3
    assert first.json()["idempotent_replay"] is False

    replay = client.post("/api/v1/admin/inventory/adjustments", json=payload, headers={"X-CSRF-Token": csrf})
    assert replay.status_code == 200
    assert replay.json()["stock_quantity"] == 7
    assert replay.json()["idempotent_replay"] is True

    # Cannot hard-delete product with movement history
    del_resp = client.delete(f"/api/v1/admin/products/{mugs['id']}", headers={"X-CSRF-Token": csrf})
    assert del_resp.status_code == 409

    # Category in use cannot be deleted
    cats = client.get("/api/v1/admin/categories").json()
    ceramics = next(c for c in cats if c["slug"] == "ceramics")
    del_cat = client.delete(f"/api/v1/admin/categories/{ceramics['id']}", headers={"X-CSRF-Token": csrf})
    assert del_cat.status_code == 409


def test_upload_validation(test_env) -> None:
    client, _ = test_env
    csrf = _login(client)

    svg = client.post(
        "/api/v1/admin/uploads",
        files={"file": ("evil.svg", b"<svg xmlns='http://www.w3.org/2000/svg'></svg>", "image/svg+xml")},
        headers={"X-CSRF-Token": csrf},
    )
    assert svg.status_code == 422

    png = client.post(
        "/api/v1/admin/uploads",
        files={"file": ("tiny.png", VALID_PNG_1X1, "image/png")},
        headers={"X-CSRF-Token": csrf},
    )
    assert png.status_code == 201
    assert png.json()["content_type"] == "image/png"
    assert png.json()["width"] == 1
    assert png.json()["height"] == 1

    # Can serve uploaded image
    media = client.get(png.json()["url"])
    assert media.status_code == 200
    assert media.headers["x-content-type-options"] == "nosniff"
