# Single-seller storefront

Responsive React + FastAPI foundation for a single-seller catalogue and WhatsApp inquiry flow. The current storefront intentionally contains no sample inventory: product management, catalogue APIs, cart reconciliation, WhatsApp checkout, admin authentication, and transactional inventory are tracked for subsequent milestones.

## Documentation

- [Product requirements](PRD.md)
- [Architecture and inventory invariants](ARCHITECTURE.md)
- [Design system](DESIGN_SYSTEM.md)
- [Database schema](DATABASE_SCHEMA.md)
- [API contracts](API_CONTRACTS.md)
- [Asset requirements](ASSET_REQUIREMENTS.md)
- [Tasks and risks](TASK_TRACKER.md)
- [Deployment preparation](DEPLOYMENT.md)

## Local development

Copy `.env.example` to `.env` and change development values as appropriate. Do not commit `.env`; production secrets must be injected by the deployment platform.

```sh
docker compose up --build
```

The frontend is at `http://localhost:5173`, the API at `http://localhost:8000`, and the OpenAPI page at `http://localhost:8000/docs`. PostgreSQL and uploaded development files use named Docker volumes.

To run checks without Docker:

```sh
cd frontend && npm ci && npm run build && npm run lint
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cd backend && .venv/bin/python -m pytest tests -q
```

## Configuration

`WHATSAPP_NUMBER` is optional during development and must be configured as international digits only (country code included) before enabling customer contact. `STORE_NAME` and `PUBLIC_BASE_URL` are public storefront configuration. The current API is an initial health/config scaffold; the full catalogue, database migrations, authentication, and business workflows remain open tracker items.