# J-01 · First visit and language choice

Merged into `main` on 2026-12-21 · PRD: J-01, S-01, S-02, S-24, FR-001 to FR-004, FR-036

## What's in it

- **Two languages, each with its own URLs**: `/en/...` (English, the default) and `/ar/...` (Arabic, right-to-left). A first visit always opens English, whatever the browser's language.
- **Language switch** in the header: keeps the page and its query, and is remembered for a year (`NEXT_LOCALE` cookie).
- **Home**: hero banner, department tiles (Women, Men, Kids), a scrolling New in row (latest 12), a delivery/payment/returns strip, and Best sellers (most units sold in the last 30 days).
- **Header**:
  - Mobile: menu drawer and a search panel.
  - Desktop: a bar with departments, search, language, account and cart.
- **Footer**.
- **404 and error pages** with search and Go to home.
- **Database**: the catalog schema, the first migration, and seed data (85 products in [prisma/products.ts](../../prisma/products.ts), 27 governorates, sample orders for Best sellers).
- **Hover effects** ease in over 0.2 s, and they're turned off for people who ask their system for reduced motion.

## Components

| Component | Runs on | What it does |
|---|---|---|
| `SiteHeader` | server | Announcement bar plus the mobile and desktop header rows |
| `MobileHeaderBar` | client | Menu drawer (`<dialog>`) and the search panel |
| `SearchForm` | client | Search box. An empty search does nothing; 1 character asks for 2 |
| `LanguageSwitch` | client | عربي / English link that keeps the path and query |
| `CartLink` | server | Cart icon. The count badge is hidden at 0 (the cart comes in a later journey) |
| `SiteFooter` | server | Help links, contact, payment badges |
| `ProductCard` | both | Photo, name, price, Sale or Sold out badge |
| `ProductRail` | client | Scrolling row with Previous and Next buttons on desktop |
| `StatusPage` | both | Body of the 404 and error pages |
| `ui/Icon`, `ui/Price`, `ui/Photo` | both | Stroke icons (directional ones mirror in Arabic), prices in EGP with Western digits, images |

Server data lives in [src/server/catalog.ts](../../src/server/catalog.ts): `getDepartments()`, `getNewArrivals()` and `getBestSellers()`.

The text for both languages is in [messages/](../../messages/), and the routes are in [src/lib/routes.ts](../../src/lib/routes.ts).

## Added since: New in and Best sellers pages

The home banner, the header's "New in" link and the "View all" links used to lead to a 404. They now open real pages:

- `/new` (`src/app/[locale]/(store)/new/page.tsx`): the 24 newest published products.
- `/best-sellers` (`src/app/[locale]/(store)/best-sellers/page.tsx`): the 12 products with the most units sold in the last 30 days (FR-004). With no sales yet it says so and links to New in.
- New component `ProductCollection` (`src/components/store/listing/ProductCollection.tsx`): breadcrumb, title, one-line intro and the product grid, with no filters or sort.
- Strings under `collections` in `messages/en.json` and `messages/ar.json`. Test: `e2e/collections.spec.ts`.
