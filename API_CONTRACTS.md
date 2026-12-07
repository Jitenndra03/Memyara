# API Contracts

Base path: `/api/v1`. JSON requests/responses, UTC ISO-8601 timestamps, UUID identifiers, stable error bodies. Public product money is an integer `price_paise`; UI formats it as INR. All admin endpoints require an active session and explicit server-side authorization.

## Common shapes

```json
{"error":{"code":"stock_unavailable","message":"The requested quantity is no longer available."}}
```

List shape: `{"items":[...],"page":1,"page_size":24,"total":0}`. Maximum `page_size` is 100. Validation failures use `422`; resource conflicts `409`; unauthenticated `401`; forbidden `403`; missing `404`.

## Authentication

| Method / path | Access | Contract |
|---|---|---|
| `POST /auth/login` | public, rate-limited | `{email,password}`; generic failure response; sets HttpOnly session cookie and returns safe admin profile + CSRF token |
| `POST /auth/logout` | admin + CSRF | revokes current session, expires cookie; idempotent |
| `GET /auth/me` | admin | safe admin profile and CSRF token |

No public registration or password-reset endpoint in initial setup. Administrator bootstrap runs through a one-time CLI command.

## Public catalogue

| Method / path | Contract |
|---|---|
| `GET /products` | Query: `q`, `category`, `min_price_paise`, `max_price_paise`, `sort=price_asc|price_desc|newest`, `page`, `page_size`. Returns active products only with primary image, current price, stock quantity/status, and category summary. |
| `GET /products/{slug}` | Active product by slug; images ordered by `sort_order`, category, description, specs (if provided), stock and related active products. |
| `GET /categories` | Active categories with product counts for active products. |
| `POST /cart/validate` | `{items:[{product_id,quantity}]}`. Revalidates product active state, current unit price, and current stock; returns per-item state and current totals in paise. Read-only; no reservation, order, or stock mutation. |
| `GET /health` | Process liveness status only; no secret or topology details. A database readiness check will be added with database integration. |

`POST /cart/validate` rejects duplicate IDs, non-positive quantities, excessive item counts, inactive/deleted products, and insufficient stock. It may return `200` with item-specific `available`, `price_changed`, or `stock_changed` states so the customer can review and reconfirm; malformed input is `422`. It never accepts client-supplied prices.

## Admin products

| Method / path | Contract |
|---|---|
| `GET /admin/products` | Paginated management view; supports `q`, `category`, `status`, `stock_status`. |
| `POST /admin/products` | Create product and optional initial stock; slug generated/validated. Positive initial stock writes movement in same transaction. |
| `GET /admin/products/{id}` | Full management product with ordered images. |
| `PUT /admin/products/{id}` | Update editable product fields and activation state. Does not silently overwrite inventory; stock changes use adjustment endpoint. |
| `DELETE /admin/products/{id}` | Delete only when audit constraints permit; otherwise `409` instructing administrator to deactivate. |

Product fields: `name`, `slug?`, `description`, `price_paise`, `original_price_paise?`, `sku?`, `category_id?`, `is_active`, `low_stock_threshold`, `seo_title?`, `seo_description?`. Product image operations attach, reorder, choose primary, update alt text, and remove an image through protected endpoints; file bytes use uploads below.

## Admin categories

`GET /categories` is public. `POST /admin/categories`, `PUT /admin/categories/{id}`, and `DELETE /admin/categories/{id}` are admin-only. Category deletion returns `409 category_in_use` when any product still references it. Category fields: `name`, `slug?`, `description?`, `image_key?`, `sort_order`, `is_active`.

## Inventory

| Method / path | Contract |
|---|---|
| `GET /admin/inventory` | Paginated products with current quantity, threshold, `in_stock|low_stock|out_of_stock`; supports stock filters and search. |
| `GET /admin/inventory/movements` | Paginated immutable movement history; filters by product/date. Includes actor and reason. |
| `POST /admin/inventory/adjustments` | `{product_id,change_amount,reason,request_key}`; integer signed delta, required non-empty reason and UUID idempotency key. Returns movement and new quantity. |

Adjustment locks the product, rejects a resulting quantity below zero with `409`, updates current quantity and inserts history atomically. Positive deltas restock; negative deltas deduct. No public checkout endpoint modifies stock.

## Uploads

- `POST /admin/uploads` accepts multipart image file with configured max size and supported raster formats (JPEG, PNG, WebP; AVIF after decoder support is verified).
- Validate actual file signature/MIME, not just filename; reject SVG, HTML, and unsupported/oversized files. Return `id`, opaque `object_key`, content type, size, dimensions, and served URL.
- Associate image with a product/category through separate authenticated metadata endpoints; upload alone does not publish an image.
- `DELETE /admin/uploads/{id}` removes only an unreferenced upload; reject referenced assets with `409`.

## Security and caching

- Admin cookie is HttpOnly, SameSite=Lax, Secure in production; mutations require CSRF token and origin validation.
- `Access-Control-Allow-Origin` is an explicit allow-list. Credentialed wildcard CORS is forbidden.
- Login and uploads are rate/size limited; admin endpoints are no-store. Public catalogue may use short cache headers with invalidation on content changes.
- Responses exclude internal storage credentials, password hashes, session tokens, and stack traces.
