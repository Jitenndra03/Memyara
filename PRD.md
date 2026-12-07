# Product Requirements Document

## Product

A premium, responsive single-seller storefront for customers to discover products, maintain a cart, and contact the seller through a prefilled WhatsApp message. A single authorized administrator manages the catalogue, images, categories, and inventory. The site does not accept or process payments and does not claim that opening WhatsApp confirms an order.

## Goals

- Make product discovery and WhatsApp inquiry straightforward on mobile and desktop.
- Let the seller manage catalogue content and stock without developer assistance.
- Keep prices and stock authoritative on the server and preserve an auditable stock history.
- Keep deployment portable across frontend, API, database, and object-storage providers.
- Meet accessibility, security, and SEO fundamentals from the start.

## Out of scope for the first release

- Payment processing, checkout/order confirmation, automatic stock reservation or deduction.
- Customer accounts, multi-seller workflows, shipping-rate calculation, and sales/revenue reporting.
- Product variants unless a concrete catalogue requirement emerges.
- Provider-specific hosting or a production deployment without the seller's approval.

## User journeys

### Customer

1. Browse the home page or paginated catalogue; search, filter by category/price, and sort.
2. Open a product by its stable, human-readable slug; inspect images, description, price, and live availability.
3. Add a quantity to a locally persisted cart, or select a quantity and choose Buy Now.
4. Before WhatsApp is launched, revalidate active status, current price, and available stock against the API.
5. Review the prefilled message in WhatsApp and send it manually. If opening a WhatsApp link fails, retain the message and offer a copy/open-link fallback.
6. If the catalogue changed, see the cart reconciled with current prices and stock and confirm again.

### Administrator

1. Sign in through a protected admin route; public registration is not available.
2. Create and edit products, categories, descriptions, prices, images, SEO metadata, and active state.
3. Set initial stock and low-stock threshold, then make subsequent changes through a reasoned adjustment.
4. Review low/out-of-stock lists and a chronological inventory movement ledger.
5. Manually deduct stock only after independently confirming a transaction with the customer.

## Functional requirements

- Public product listing supports search, category and price filters, sorting by price/newest, and bounded pagination.
- Only active products and categories are exposed publicly. Product detail includes image gallery, stock state, related products, and metadata.
- Cart persistence stores product identifiers and quantities, never authoritative prices. A server validation response reconciles availability and price before checkout.
- Prices are integer minor units (paise); no floating-point arithmetic is used for prices or totals.
- Stock changes and their movement records commit together in one database transaction. Concurrent adjustments serialize on the product row.
- A purchase intent is not persisted by WhatsApp link generation. Opening WhatsApp has no effect on stock.
- Admin product/category CRUD, multiple product images, primary image/order management, and inventory movement listing are protected server-side.
- Admin overview reports product and inventory counts only; no inferred revenue or orders.
- WhatsApp number and public base URL are environment configuration, not constants in source code.

## Quality requirements

- Mobile-first, keyboard-accessible semantic UI with visible focus and reduced-motion support.
- Responsive optimized product imagery, lazy loading below the fold, and route-level code splitting.
- Server-side validation, protected admin APIs, restrictive CORS, security headers, safe errors, and upload limits.
- Open Graph/canonical metadata, robots.txt, sitemap, and Product structured data for public pages.
- Automated API tests cover authorization, stock boundaries, adjustment atomicity, and cart validation; frontend tests cover cart math and message construction.

## Acceptance criteria

- A visitor can complete a single-product and multi-product WhatsApp handoff using current server prices and quantities.
- Attempts to request an inactive, missing, or insufficient-stock product are rejected before handoff.
- The cart clearly reconciles stale price/stock and never claims an order was confirmed.
- An administrator can set stock, adjust it with a reason, and inspect matching old/new quantities in history.
- Two concurrent inventory adjustments cannot silently overwrite one another or produce inconsistent movement history.
- An anonymous visitor cannot access or mutate admin resources.
- The project runs locally from documented environment configuration and Docker Compose without external paid services.

## Pending business inputs

The seller's display name, approved logo, product copy/prices/images, WhatsApp international number, public domain, and final hosting choices are intentionally configuration/content inputs. Development uses clearly marked placeholders and must not present them as real inventory.
