# J-02 · Browse a category and filter

Branch `journey/j02-browse-category` · PRD: J-02, S-03, FR-004, FR-005

## What's new

- **Category pages**: `/en/c/women` (a whole department) and `/en/c/women/dresses` (one subcategory), in both languages. They show a breadcrumb, the title, a product count, and a grid with 2 columns on phones and 3 on desktop. Each page holds 24 products, with page links below the grid.
- **Filters**: size, colour, price range (EGP), and subcategory (department pages only). Each filter shows only the options the category actually has.
  - Size and colour match **in-stock** variants only. A product appears only when one variant matches both at once, so "Size M + Black" means a black dress in M is in stock.
- **Sort**: Newest (default), Price: low to high, Price: high to low.
- **Chips**: each active filter shows as a chip you can remove, plus **Clear all**. The count updates with every change.
- **Mobile**: a **Filter (n)** button opens a sheet that slides up from the bottom. Results update behind it, and **Show N items** closes it.
- **Desktop**: the filters sit in a sidebar, and the title, count and sort share one row.
- **The URL holds the filters**, e.g. `/en/c/women/dresses?size=M&min=500&max=1000&sort=price-asc`. You can share or bookmark a filtered page, and the browser's Back button undoes a filter.
- **Empty and error states**:
  - No matches shows "No items match these filters" with **Clear filters**.
  - A failed update keeps the old results on screen with an inline error and **Retry**.
  - An unknown category shows the 404 page.

## Try it

```powershell
npm.cmd run dev
```

Then open:
- http://localhost:3000/en/c/women/dresses
- http://localhost:3000/ar/c/women
- On the home page: Menu → Women → Dresses

With the seed data, Dresses has 6 items. Size M gives 5, because the long knit dress is sold out. Size M plus 500–1,000 EGP gives 2.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/c/[department]/page.tsx](../../src/app/[locale]/(store)/c/[department]/page.tsx) | Department route: metadata (title, description, hreflang) and prerendering of every department |
| [src/app/[locale]/(store)/c/[department]/[category]/page.tsx](../../src/app/[locale]/(store)/c/[department]/[category]/page.tsx) | Subcategory route, same idea |
| [src/app/api/listing/route.ts](../../src/app/api/listing/route.ts) | `GET /api/listing?dept=women&cat=dresses&size=M…`: the next results as JSON, used when filters change |
| [src/server/listing.ts](../../src/server/listing.ts) | Server data: `getCategoryPath()` (looks up a department or subcategory from its URL), `getListingFacets()` (the filter options), `getListing()` (one page of filtered, sorted products). Cached, tagged `products` |
| [src/lib/listing.ts](../../src/lib/listing.ts) | Shared rules: reads and writes filters in the URL, page size (24), page-link window, size order, colour keys |
| [src/lib/listing.test.ts](../../src/lib/listing.test.ts) | Unit tests for those rules |
| [e2e/j02-browse-category.spec.ts](../../e2e/j02-browse-category.spec.ts) | Browser tests for every J-02 step and edge case |

## New components (`src/components/store/listing/`)

| Component | Runs on | What it does |
|---|---|---|
| `CategoryPage` | server | Looks up the category (404 if unknown), builds the breadcrumb, and shows a skeleton while the results load |
| `CategoryBrowser` (renamed `ListingBrowser` in J-03) | client | Keeps the page in sync with the URL: fetches results, keeps old ones while loading (dimmed) or on error (Retry), and handles the toolbar, sort, empty state and mobile filter sheet |
| `FilterPanel` | client | Size buttons, colour swatches, price Min/Max with Apply, subcategory checkboxes. Used in both the sidebar and the sheet |
| `ActiveFilters` | client | Removable chips and Clear all |
| `Pagination` | client | Previous · 1 … 4 5 6 … 9 · Next. These are real links, so they work without JavaScript and search engines can follow them |
| `Breadcrumb` | server | Home / Women / Dresses |
| `layout.ts` | both | Shared layout classes, so the loading skeleton lines up with the real page |

Changed:
- `ProductCard` and the catalog card query are reused unchanged. `cardSelect` and `toCard` are now exported from [src/server/catalog.ts](../../src/server/catalog.ts).
- New `filter` icon in `Icon`.
- New `listing` section in `messages/en.json` and `messages/ar.json`.

## How it works

1. The **server** renders the first results for the URL the shopper opened, so a shared filtered link opens already filtered and search engines see real products. The breadcrumb, title and filter options are prerendered (they don't depend on the URL query), and the grid streams in.
2. When the shopper changes a filter, the **browser** pushes the new URL, then asks `/api/listing` for the results. Results it has already fetched are reused, so Back is instant.

## Decisions and known limits

- **Unknown category** (`/en/c/women/socks`): shows the 404 page with a `noindex` tag, but the HTTP status is 200. With Partial Prerendering the page shell has already been sent when the page finds the category missing; this is documented Next.js behaviour. A real 404 status would need a database check in the proxy on every request.
- **Page links** only appear above 24 products. The seed has at most 8 per department, so you won't see them yet; the unit tests cover the 30 → 24 + 6 case.
- **Product links** (`/p/...`) still show the 404 page. The product page is a later journey.
- **New in** and **Best sellers** "View all" links still show the 404 page as well.
- Subcategory pages don't offer a subcategory filter. You're already in one subcategory, and the breadcrumb leads back to the department.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (11 unit tests) · `npm.cmd run test:e2e` (18 browser tests: 8 J-01 + 10 J-02). All pass.
