# Deployment Preparation

## Current status

Hosting is deliberately provider-neutral. No provider has been selected, deployed to, or purchased. A current, like-for-like pricing/limit comparison is still required before approval because free tiers and quotas change. The reference site's hosting choices are not treated as this project's deployment recommendation.

## Portable deployment shape

- `frontend/`: static Vite build served by a static hosting/CDN provider.
- `backend/`: containerized FastAPI service; run Alembic migrations as a release step, not independently in every web worker.
- PostgreSQL: managed service with backups, TLS, and documented restore procedure.
- Media: S3-compatible object storage/CDN in production; Docker named volume for development only.
- Configuration: environment variables/secrets; no provider SDK in domain logic. `DATABASE_URL`, allowed frontend origins, public base URL, WhatsApp number, session secret, storage endpoint/bucket/credentials, and upload limits are deployment settings.

## Candidate comparison

Pricing pages were checked on **2026-12-07**; USD, before taxes, and subject to change. Costs depend on region and workload. These are candidates, not a provider choice or deployment approval.

| Layer / candidate | Current entry cost and relevant limits | Portability, scaling, and cautions |
|---|---|---|
| **Cloudflare Pages** (static frontend) | Free tier; up to 500 builds/month, 20,000 files/site, 25 MiB per asset, and 100 custom domains/site. The fetched limits page does not state a static-bandwidth ceiling. | Static assets/CDN, custom domains and deploy history are attractive for this Vite app. Functions consume Workers quotas; deploy the API separately. Confirm commercial terms, build usage, and regional support for any functions. |
| **Vercel** (static frontend) | Hobby $0; docs list 100 GB fast transfer/month, 1M CDN requests, 50 domains/project, and 100 deployments/day. Pro is $20/month. | Convenient previews/rewrites and a straightforward React workflow. Review Hobby terms for a commercial storefront and image-optimization usage; avoid coupling API/storage to Vercel-specific functions. |
| **Render** (FastAPI + optional Postgres) | Hobby workspace $0 plus compute; lowest listed non-free web compute is $7/month (512 MB RAM). PostgreSQL lowest listed paid size is $6/month (256 MB RAM, 100 connections); extra Postgres storage $0.30/GB. Free compute is available but is not an always-on production baseline. | Container deployment, managed TLS, web service and Postgres in one platform. Paid API + smallest paid DB starts around $13/month before storage/egress. Verify free-database expiry/backup policy, nearest region, disk/backup charges, and upgrade path. |
| **Railway** (FastAPI + optional Postgres) | Hobby is $5/month with $5 included usage. Free is $0 with $5/month usage credits but services sleep after 5–10 minutes idle. Hobby permits up to 5 GB volume/service and 2 custom domains. Usage prices: $10/GB-month memory, $20/vCPU-month, $0.15/GB-month volumes, $0.05/GB service egress; object storage $0.015/GB-month with free egress. | Convenient one-click Postgres and usage-based containers; API and DB compute both consume credits/usage. Always-on production needs a paid plan. Model peak RAM, DB backups, bandwidth, project limits, and region before choosing. |
| **Neon** (PostgreSQL) | Permanent Free plan: 100 projects, 100 CU-hours/project, up to 2 CU, 1 GB/project (20 GB/account), and 5 GB egress/project; free compute scales to zero after 5 minutes. Launch is usage-based: $0.106/CU-hour and $0.35/GB-month storage; Neon cites about $15/month as typical for a small Launch DB. | Standard PostgreSQL connection works with SQLAlchemy and Alembic. Free tier is useful for development but scale-to-zero/quotas and short history make it a poor unexamined production backup plan. Verify region, retention/restore, connection pooling, and estimate at actual workload. |
| **Supabase** (PostgreSQL, optional storage) | Free: $0, 500 MB DB, 5 GB egress, 1 GB file storage; free projects pause after 1 week inactive. Pro starts at $25/month, includes $10 compute credit (one Micro), 8 GB DB, 250 GB egress, 100 GB file storage, and daily backups for 7 days. | PostgreSQL is usable independently of its extra platform APIs. A continuously available paid DB-only project is about $25/month before overages; additional projects/compute add cost. Check region, direct/pooler connections, backup restore, and export portability. |
| **Cloudflare R2** (S3-compatible media) | First 10 GB-month Standard storage, 1M Class A and 10M Class B operations/month are free; then $0.015/GB-month, $4.50/M Class A, $0.36/M Class B. Internet egress is free. | S3-compatible and low-cost for product images, but no image transforms are included; add a separate image CDN/transformer. Verify signed operations, CORS, lifecycle, custom-domain caching, and object export. |
| **Cloudinary** (managed media) | Free forever tier includes 25 monthly credits; paid Plus is listed at $99/month monthly or $89/month annual. | Upload/transform/CDN features simplify responsive image delivery, but the free credit is a usage budget, not an unlimited storage/bandwidth promise. Measure image transformations and delivery with the actual catalogue before relying on it. Export originals and keep the storage adapter provider-neutral. |

### Cost and reliability implications

- Lowest visible non-sleeping candidate combinations are not zero-cost: e.g. Cloudflare Pages + Render's smallest paid web service and PostgreSQL are about **$13/month plus storage, traffic and tax**, or Railway Hobby plus metered API/DB usage. These figures are indicative and not a quote.
- Managed database free tiers may pause/scale to zero or have limited retention. Production should budget for always-available compute, backups, restore tests, and an independent media store.
- A production-ready early storefront could use Cloudflare Pages + a paid FastAPI service + Neon Launch or paid managed Postgres + R2; this remains a candidate only. Choose based on measured monthly traffic, data region/latency (including India access), restore requirements, accepted idle behavior, and total cost.
- No candidate has yet been evaluated for the seller's traffic, region, support requirements, or acceptable monthly ceiling. Do not select or buy services until the seller approves those decisions.

### Sources checked

- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [Vercel pricing](https://vercel.com/pricing) and [Hobby limits](https://vercel.com/docs/plans/hobby)
- [Render pricing](https://render.com/pricing) and [Postgres docs](https://render.com/docs/postgresql)
- [Railway pricing](https://railway.com/pricing)
- [Neon pricing](https://neon.com/pricing) (page stated last updated 2026-12-01)
- [Supabase pricing](https://supabase.com/pricing)
- [Cloudinary pricing](https://cloudinary.com/pricing)

## Local development (target)

Docker Compose should start the API, PostgreSQL, frontend dev server, and persistent local uploads volume. `.env.example` documents required variables with safe non-secret development placeholders. Production-like startup should fail clearly if required secrets/origins/storage settings are missing.

## Production checklist (not yet complete)

- [ ] Seller approves provider, region, cost ceiling, domain, and service plans.
- [ ] Set a strong unique admin password using the bootstrap CLI; store only its hash.
- [ ] Configure HTTPS, secure cookies, CORS allow-list, CSRF/origin protection, and login rate limits.
- [ ] Configure PostgreSQL backups and verify a restore; run migration against staging first.
- [ ] Configure persistent object storage, allowed MIME types, byte limits, CDN cache policy, and backup/deletion behavior.
- [ ] Set public URL and WhatsApp number; verify generated click-to-chat URL on mobile and desktop.
- [ ] Add monitoring, error alerts, log retention, liveness/readiness checks, and dependency updates.
- [ ] Validate SEO, accessibility, responsive layouts, and critical journeys on staging.
- [ ] Obtain seller sign-off before production deployment. No deployment or purchase is authorized by this document.
