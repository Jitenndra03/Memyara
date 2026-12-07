# Architecture

## System overview

```text
Browser (React + Vite)
  ├─ public catalogue and cart (TanStack Query + Zustand)
  ├─ admin UI (same app, protected route UX only)
  └─ versioned HTTPS REST API
       FastAPI → service layer → SQLAlchemy → PostgreSQL
                         └────→ storage adapter → local volume (dev) / S3-compatible object storage (prod)

WhatsApp click-to-chat ← browser-generated message after server-side cart/product revalidation
```

The frontend is not an authorization boundary. Every admin request is authenticated and authorized by FastAPI. The browser sends product IDs and quantities to validate a cart; it never submits a trusted price or stock count. The API returns current product data and available quantities. WhatsApp link generation does not reserve stock, write an order, or change inventory.

## Repository layout

```text
frontend/                 React, Vite, TypeScript, Tailwind
  src/app/                router, providers, route guards
  src/features/           catalog, product, cart, admin, inventory
  src/lib/                API client, money, WhatsApp helpers
backend/
  app/api/v1/              routers and dependency wiring
  app/core/                settings, security, errors
  app/models/              SQLAlchemy entities
  app/schemas/             Pydantic request/response contracts
  app/services/            inventory, catalogue, storage, auth
  alembic/                 database migrations
  tests/                   unit and API integration tests
```

Routes remain thin: parse/validate request, call a service, serialize a schema. Services enforce business invariants and use explicit transaction boundaries. SQLAlchemy sessions are request-scoped. Alembic is the only schema change mechanism.

## Technology choices

- Frontend: React + Vite + TypeScript, Tailwind CSS, React Router, TanStack Query for API state, Zustand for local cart identifiers/quantities, React Hook Form + Zod for admin/customer forms, Lucide icons. Add Framer Motion only if a concrete interaction needs it; support reduced motion.
- Backend: FastAPI, Pydantic, SQLAlchemy 2, Alembic, PostgreSQL. Use integer paise throughout.
- Authentication: one-time admin provisioning command; Argon2id password hash; opaque random session token in an `HttpOnly`, `Secure` (production), `SameSite=Lax` cookie. Store only a hash of the token server-side and expire/revoke sessions. Protect cookie-authenticated mutations with CSRF token/origin checks. No registration endpoint.
- Upload storage: adapter interface with a persistent local volume for development and S3-compatible provider for production. The database stores object keys and metadata, not image bytes.
- Configuration: validated environment settings, `.env.example` without secrets. Origins, base URL, WhatsApp phone, storage, and database connection are deploy-time values.

## Inventory consistency (critical)

1. Product stock is the sole availability source; do not create an independent stock cache.
2. Initial stock is set on product creation and is represented by an initial movement when quantity is non-zero.
3. Every later change calls one inventory service operation with a signed delta, reason, and actor.
4. In one transaction, lock the product row (`SELECT ... FOR UPDATE`), validate resulting stock is nonnegative, update `stock_quantity`, and insert the immutable movement containing old quantity, delta, new quantity, reason, and admin ID. Commit both or neither.
5. DB constraints require nonnegative stock, movement `new_quantity = previous_quantity + change_amount`, and valid product/admin references. Use a retry-safe explicit adjustment ID/idempotency key for retried mutation requests.
6. Cart validation is a read-only recheck. It returns current price/availability; it creates no reservation and never decrements stock. Stock may change after validation and before the seller receives the message; this remains a manual inquiry, not a confirmed order.

## API conventions

- Prefix `/api/v1`; JSON and ISO-8601 UTC timestamps.
- Public errors use stable machine-readable `code` and safe `message`; never return SQL, tracebacks, or secrets.
- List responses carry `items`, `page`, `page_size`, `total`; enforce a page-size ceiling.
- Prices are integer paise; format as INR only at the UI boundary.
- Use `409 Conflict` for stock/slug/category-in-use conflicts, `401` for no session, `403` for insufficient privilege, `404` for missing resources, `422` for invalid payloads.
- CORS is an explicit configured origin allow-list, credentials only for the admin API, never wildcard with cookies.

## Security and operations

- HTTPS termination at the hosting edge; HSTS and security headers in production.
- Login rate limits and generic credential failure messages; enforce server-side authorization on every admin router.
- Validate upload content by size, extension and decoded MIME/signature; randomize object keys, reject SVG/active content by default, and prevent path traversal.
- Restrict database credentials, storage credentials, and session secrets to runtime environment/secrets manager. Never bake them into images or frontend bundles.
- Health endpoint reports process readiness without exposing database credentials or internal topology.
- Structured logs exclude passwords, session IDs, and customer message/address details. Avoid collecting checkout contact data because checkout is a WhatsApp handoff.

## SEO/performance

Product routes use canonical slugs, title/description/Open Graph fields, Product JSON-LD with current public price and stock availability, and server-generated sitemap/robots metadata where possible. Because the first frontend is a Vite SPA, evaluate prerender/SSR for public product pages before launch if indexing checks show client-rendered pages are insufficient. Split admin/catalog routes, paginate API results, and serve responsive images through storage/CDN transformations where supported.

## Decisions and open items

- PostgreSQL is the source of truth; no payment/order workflow in v1.
- Local filesystem storage is development-only; production requires persistent object storage.
- Hosting is provider-neutral until current plan limits, geography, pricing, and operational needs are confirmed.
- Confirm production domain, WhatsApp number, brand name/logo, product data, and final provider before production configuration.
