# Asset Requirements

All production brand and product assets must be supplied or approved by the seller. Development placeholders must be visibly identified as placeholders and must never be shown as actual inventory. Prefer original photography and avoid unlicensed brand/product imagery.

Temporary, visibly watermarked stock placeholders and their source licenses are recorded in [ASSET_SOURCES.md](ASSET_SOURCES.md). Replace them with seller-approved assets before launch.

| Asset | Purpose | Recommended dimensions / ratio | Format | Status |
|---|---|---|---|---|
| Primary brand logo | Header, footer, admin login | SVG vector; also 512×512px transparent PNG fallback | SVG + PNG | Required |
| Favicon/app icon | Browser tab and mobile shortcut | 32×32, 180×180, 512×512px | SVG/PNG | Required |
| Homepage hero image | Editorial home banner | 2400×1400px or larger, landscape 12:7; keep focal subject centered for mobile crop | WebP/AVIF, source JPEG | Required |
| Product primary image | Catalogue cards and product hero | 1600×2000px minimum, portrait 4:5 | WebP/AVIF, source JPEG/PNG | Required per product |
| Product gallery images | Product details and alternate angles | 1600×2000px preferred; consistent crop/lighting | WebP/AVIF, source JPEG/PNG | Optional, recommended |
| Category image | Category navigation/collection sections | 1600×1200px, landscape 4:3 | WebP/AVIF, source JPEG | Optional |
| About/brand story image | About section/page | 1800×1200px, landscape 3:2 | WebP/AVIF, source JPEG | Optional |
| Open Graph share image | Link previews | 1200×630px, landscape 1.91:1 | WebP/JPEG/PNG | Optional; required before launch |
| Product descriptions/specifications | Detail pages and SEO | Text supplied in plain text/document; no embedded scripts | Text | Required per product |
| Product catalogue data | Names, SKU, price, category, stock/threshold | CSV/XLSX template to be prepared during admin work | CSV/XLSX | Required before launch |

## Image guidance

- Remove EXIF/GPS metadata before public delivery; provide alt text describing the product, not keyword stuffing.
- Use consistent lighting, backgrounds, and scale across a category.
- Keep source masters; delivery variants should be responsive and compressed. Do not upscale low-resolution originals.
- No placeholder image may carry a real product name, SKU, price, or claim.
- Upload limits and supported formats are server configuration; verify final limits with the chosen storage plan.

## Seller inputs before production

Brand display name and approved logo; actual product names/descriptions/specifications/prices/SKUs/categories/stock; product and category imagery; WhatsApp phone number in international digits-only format; approved domain and share preview copy.
