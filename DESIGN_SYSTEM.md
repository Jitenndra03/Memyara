# Design System

## Direction

An editorial, tactile storefront inspired by the reference's product-first compositions and considered typography, not its brand assets, copy, colors, or page layouts. The requested earthy identity is the source of truth. Product photography should carry the visual interest; UI chrome stays quiet and legible.

Reference reviewed: [JORIQUE live site](https://jorique-nine.vercel.app/), [source repository](https://github.com/addysrii/jorique), especially its `src/pages/Home.tsx`, `src/index.css`, and `tailwind.config.js`. Its observed design system uses Cormorant Garamond with Manrope, warm neutral surfaces, spacious image-led collection sections, category exploration, and restrained page transitions. The storefront must use its own content and visual compositions.

## Color tokens

| Token | Initial value | Use |
|---|---|---|
| `color-brand` | `#606B45` | Primary actions, active states |
| `color-brand-hover` | `#4E5937` | Hover/pressed primary actions |
| `color-secondary` | `#795548` | Secondary emphasis |
| `color-page` | `#F3EBDD` | Main page background |
| `color-surface` | `#FAF7F0` | Cards, drawers, forms |
| `color-text` | `#302820` | Main text |
| `color-muted` | `#6D655A` | Supporting text |
| `color-accent` | `#A3A987` | Muted highlights |
| `color-border` | `#DED3C0` | Rules and control borders |
| `color-danger` | `#9B3D32` | Errors and unavailable states |
| `color-success` | `#465C3A` | In-stock confirmation |

Tokens belong in CSS custom properties and Tailwind theme mapping; components must use semantic tokens rather than hardcoded palette values. Verify contrast for each text/background pairing before release; do not use muted colors for small text unless they pass WCAG AA.

## Type

- Display/headings: `Cormorant Garamond`, with Georgia/serif fallback; use sparingly for editorial hierarchy and product names.
- Interface/body: `Manrope`, with system sans-serif fallbacks; use for navigation, product details, forms, and supporting copy.
- Prices and quantities: tabular numerals.
- Load only required font weights and use `font-display: swap`.

## Layout and spacing

- Mobile-first content width with a centered desktop max-width around 80rem.
- 4px spacing base; common rhythm 8/12/16/24/32/48/64px.
- Use generous section whitespace, thin sand-colored dividers, and asymmetric editorial layouts where images remain dominant.
- Product listing: 2 columns on small phones where card content remains usable; 3 at tablet/compact desktop; 4 at wide desktop.
- Product imagery uses a consistent `4:5` crop for cards; product detail may use a wider gallery, preserving original aspect ratio where possible.
- Use square or subtly rounded corners, not pill-shaped cards by default. Buttons and inputs may use small consistent radii.

## Components and states

- Header: understated wordmark, primary navigation, search, cart count, and a compact mobile menu with accessible labels and focus management.
- Buttons: olive primary, outlined secondary, text-link tertiary; clear disabled/loading/focus/hover states.
- Product card: image, short name, INR price, optional original price, availability label, product link, add-to-cart action. Avoid fabricated stock urgency.
- Forms: persistent labels, inline field errors, server error summary, disabled submission during requests.
- Admin: functional data tables and compact forms; prioritize stock status and reasoned adjustments over decorative dashboard metrics.
- Motion: brief opacity/transform transitions only; respect `prefers-reduced-motion`, never gate shopping on an intro animation.
- Empty/error/loading states are styled and understandable, not blank areas or silent failures.

## Accessibility

- Semantic landmarks and ordered headings; all interactive elements keyboard operable.
- Visible focus ring using a high-contrast token; focus is not removed.
- Dialogs/drawers trap and restore focus; announce cart and validation changes politely.
- Provide meaningful alternative text for product imagery; decorative images have empty alt text.
- Do not communicate stock or validation state by color alone.
- Maintain WCAG 2.2 AA contrast and touch targets of at least 44x44 CSS pixels where practical.

## Responsive and imagery behavior

- Start with mobile navigation and single-column product detail; progressively enhance at `sm`, `md`, and `lg`.
- Use `srcset`/responsive transformations from the configured storage/CDN adapter when available; lazy-load below-fold media and eagerly load the primary hero image.
- Hero uses supplied brand photography after delivery; a clearly labeled neutral development placeholder is acceptable meanwhile.
