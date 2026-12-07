# Database Schema

PostgreSQL is the system of record. IDs are UUIDs; timestamps are timezone-aware UTC. Monetary amounts are integer paise (`BIGINT`), never floating-point. Apply all schema changes with reviewed Alembic migrations.

## Tables

### `admin_users`

| Column | Type | Constraints / notes |
|---|---|---|
| `id` | UUID | primary key |
| `email` | CITEXT or normalized VARCHAR | unique, required |
| `password_hash` | VARCHAR | Argon2id encoded hash; required |
| `is_active` | BOOLEAN | required, default true |
| `created_at`, `updated_at` | TIMESTAMPTZ | required |

No public user creation. Provision the initial administrator through a protected CLI command.

### `admin_sessions`

`id UUID PK`, `admin_user_id UUID FK -> admin_users ON DELETE CASCADE`, `token_hash VARCHAR UNIQUE`, `csrf_token_hash VARCHAR`, `expires_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ`, nullable `revoked_at`. Index `admin_user_id`, `expires_at`; never store the raw cookie token.

### `categories`

`id UUID PK`, `name VARCHAR(120) NOT NULL`, `slug VARCHAR(140) UNIQUE NOT NULL`, `description TEXT`, nullable `image_key VARCHAR`, `sort_order INTEGER NOT NULL DEFAULT 0`, `is_active BOOLEAN NOT NULL DEFAULT true`, timestamps. Index active/sort order.

### `products`

| Column | Type | Constraints / notes |
|---|---|---|
| `id` | UUID | primary key |
| `name` | VARCHAR(200) | required |
| `slug` | VARCHAR(220) | unique, required |
| `description` | TEXT | required |
| `price_paise` | BIGINT | required, `>= 0` |
| `original_price_paise` | BIGINT nullable | null or `>= price_paise` |
| `sku` | VARCHAR(80) nullable | unique when present |
| `category_id` | UUID nullable | FK category, `ON DELETE RESTRICT` |
| `is_active` | BOOLEAN | required, default false until published |
| `stock_quantity` | INTEGER | required, `>= 0` |
| `low_stock_threshold` | INTEGER | required, `>= 0`, default 5 |
| `seo_title` | VARCHAR(70) nullable | optional |
| `seo_description` | VARCHAR(180) nullable | optional |
| `created_at`, `updated_at` | TIMESTAMPTZ | required |

Indexes: unique slug; unique SKU where non-null; `(is_active, created_at DESC)`; `(category_id, is_active)`; `(price_paise, id)` for filtered ordering. `CHECK` price and stock invariants. Product variants are omitted in v1 until confirmed necessary.

### `product_images`

`id UUID PK`, `product_id UUID FK -> products ON DELETE CASCADE`, `object_key VARCHAR UNIQUE NOT NULL`, `alt_text VARCHAR(250) NOT NULL`, `sort_order INTEGER NOT NULL DEFAULT 0`, `is_primary BOOLEAN NOT NULL DEFAULT false`, `content_type VARCHAR(80) NOT NULL`, `byte_size INTEGER NOT NULL CHECK (> 0)`, `width INTEGER`, `height INTEGER`, `created_at TIMESTAMPTZ`. Index `(product_id, sort_order)`. Enforce at most one primary image per product with a partial unique index. Object deletion is coordinated with the storage adapter; failed cleanup is logged/retried rather than deleting unrelated files.

### `inventory_movements`

`id UUID PK`, `product_id UUID FK -> products ON DELETE RESTRICT`, `admin_user_id UUID FK -> admin_users ON DELETE RESTRICT`, `previous_quantity INTEGER NOT NULL CHECK (>= 0)`, `change_amount INTEGER NOT NULL CHECK (<> 0)` except a documented zero-quantity initial set if needed, `new_quantity INTEGER NOT NULL CHECK (>= 0)`, `reason VARCHAR(300) NOT NULL`, `request_key UUID UNIQUE NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`; check `new_quantity = previous_quantity + change_amount`. Index `(product_id, created_at DESC)`, `(created_at DESC)`. Rows are immutable; corrections are compensating movements, not edits/deletes.

Initial stock is recorded as `initial_stock` on creation when positive. A product with movement history cannot be hard-deleted; deactivate/archive it instead. For products without history, deletion may remove dependent image metadata and request storage cleanup.

## Relationships and delete policy

- Product to category: many-to-one; category deletion is rejected while any products reference it (including inactive products). Reassign first.
- Product to images: one-to-many; metadata cascades only when product deletion is permitted.
- Product/admin to inventory movements: restrict deletion to preserve the audit trail.
- Admin to sessions: session cascade on administrator deletion/revocation.

## Transaction invariants

- Creating a product with initial stock and its initial movement is atomic.
- Inventory adjustments lock the product row, validate nonnegative result, write product and movement in the same transaction, and use unique request keys for safe retries.
- Product and category slugs/SKUs have database uniqueness constraints; application pre-checks improve feedback but do not replace constraints.
- Public stock state derives from `products.stock_quantity`; no independently maintained count is allowed.
