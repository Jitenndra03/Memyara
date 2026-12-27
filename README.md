# Memyara — Single-Seller Storefront

Responsive React + FastAPI storefront for a single-seller catalogue, cart reconciliation, WhatsApp click-to-chat inquiry handoff, and protected admin inventory management. Pre-configured with clearly marked **sample/demo data** for local development.

## Documentation

- [Product requirements](PRD.md)
- [Architecture and inventory invariants](ARCHITECTURE.md)
- [Design system](DESIGN_SYSTEM.md)
- [Database schema](DATABASE_SCHEMA.md)
- [API contracts](API_CONTRACTS.md)
- [Asset requirements](ASSET_REQUIREMENTS.md)
- [Tasks and risks](TASK_TRACKER.md)
- [Deployment preparation](DEPLOYMENT.md)

## Quick start (Docker Compose)

```sh
docker compose up --build
```

On startup, the API runs Alembic migrations (`alembic upgrade head`) and seeds idempotent demo data (`SEED_DEMO_DATA=true`):
- **Storefront:** `http://localhost:5173`
- **Admin panel:** `http://localhost:5173/admin`
- **API & OpenAPI docs:** `http://localhost:8000/docs`

### Demo admin credentials (local dev only)

- **Email:** `admin@memyara.local`
- **Password:** `Admin@12345`

## Seeded sample data

- **4 categories:** Ceramics, Textiles, Tableware, Home Fragrance
- **10 active products + 1 unpublished draft product** with integer paise prices, placeholder artwork (`frontend/public/assets/`), mixed stock levels (in stock, low stock, out of stock), and initial inventory movement history.

## Local checks (without Docker)

```sh
cd backend && .venv/bin/python -m pytest tests -v && .venv/bin/ruff check app tests
cd frontend && npm run build && npm run lint
```

To run Alembic and demo seed manually against PostgreSQL:

```sh
cd backend
.venv/bin/alembic upgrade head
.venv/bin/python -m app.cli seed-demo
```

To create a custom admin account:

```sh
cd backend
.venv/bin/python -m app.cli create-admin --email you@example.com --password 'StrongPassword!'
```

## Notes before production

- Replace demo credentials, sample products, placeholder imagery, and `SESSION_SECRET`.
- Set `WHATSAPP_NUMBER` in international digits-only format (country code included, e.g., `918542950010`).
- Set `SEED_DEMO_DATA=false` and `SESSION_COOKIE_SECURE=true` in production.
- Move uploads from local disk to persistent S3-compatible object storage.
