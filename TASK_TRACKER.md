# Task Tracker

Initial baseline: starter workspace inspected on 2026-12-07. It contains an empty `README.md` and empty `backend/` and `frontend/` directories; no Git metadata or existing implementation was found.

## Role roster and coordination

| Role | Responsibility / ownership | Status |
|---|---|---|
| Technical Lead / Architect | Own contracts, schema, dependencies, integration decisions, and this tracker | Active (coordinating directly) |
| UI/UX Designer | Own design tokens, responsive/accessibility review | Design direction documented; visual review pending implementation |
| Frontend Developer | Own `frontend/` implementation and client contracts | Foundation scaffolded; workflows pending |
| Backend Developer | Own `backend/app/` API and business rules | Health/config scaffolded; business APIs pending |
| Database / Infrastructure Engineer | Own models, Alembic, Docker, env and storage adapter | Not started |
| QA / Security Engineer | Own test plan, security and accessibility validation | Not started |
| Integration / DevOps Engineer | Own CI, local/prod configuration and provider comparison | Local Compose and provider comparison documented; CI pending |

Multi-agent execution was attempted for repository reconnaissance, reference review, and hosting research, but this runtime rejected each subagent request as an unsupported model. The Technical Lead completed the initial workspace and reference inspection directly; no delegated implementation is being represented as complete.

## Milestones

| ID | Work item | Owner | Status | Depends on |
|---|---|---|---|---|
| M1 | Inspect starter and reference | Technical Lead | Done | — |
| M2 | Define PRD, visual system, API, schema, inventory and assets | Technical Lead | Done | M1 |
| M3 | Scaffold React/FastAPI foundations, environment config and local Docker | Integration / Backend / Frontend | Done | M2 |
| M4 | Implement database models, migrations, admin bootstrap and authentication | Backend / Database | Pending | M3 |
| M5 | Implement catalogue, uploads and transactional inventory APIs | Backend / Database | Pending | M4 |
| M6 | Implement responsive storefront, cart reconciliation and WhatsApp handoff | Frontend / UI/UX | Pending | M3, M5 |
| M7 | Implement protected admin product/category/inventory workflows | Frontend / Backend | Pending | M4, M5 |
| M8 | Add unit/API/browser tests and security/accessibility checks | QA / Security | Pending | M5, M6, M7 |
| M9 | Add CI, operational/deployment docs and hosting comparison | DevOps | In progress | M3, M8 |
| M10 | Release readiness review and seller content/configuration | Technical Lead + seller | Pending | M8, M9 |

## Current risks / decisions

- No supplied logo, product data, product images, WhatsApp number, domain, or chosen hosting provider. Configuration and placeholders must remain neutral until provided.
- Workspace is not a Git repository; change history/branch protection is unavailable until initialized externally or requested.
- Production object storage and a provider with PostgreSQL persistence must be selected before deployment; local filesystem is only for development.
- WhatsApp handoff cannot guarantee stock remains unchanged after server validation; seller confirms availability and manually adjusts stock after an actual sale.
- Production SEO for a Vite SPA must be validated; prerendering/SSR may be needed for reliable search indexing.
- Login throttling/session storage must be suitable for the eventual multi-instance deployment; avoid process-local state in production.
- The current runnable API intentionally exposes only liveness and public storefront configuration; persistence, authentication, catalogue, inventory, and cart workflows remain unimplemented.
