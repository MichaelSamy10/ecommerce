# J-03 · Search

Branch `journey/j03-search` · PRD: J-03, S-01, S-04, FR-005, FR-006

## What's new

- **Search results page**: `/en/search?q=linen` and `/ar/search?q=كتان`. It has a breadcrumb, a search box holding the term (ready to refine), the title "Results for 'linen'", the count and the product grid.
- **What's searched**: product names, descriptions, categories and departments, in both languages. Colours are searched too, so "black dress" and "فستان أسود" work.
- **How words match**:
  - Every word must match, in any order: "linen shirt" finds the men's linen shirt only.
  - English words match from the start of a word: "men" finds "Men's shirt" but not "Women"; "dress" finds "dresses".
  - Arabic words match anywhere, because Arabic attaches prefixes like "ال" and "و".
- **Arabic spelling variants count as the same**: أ/إ/آ/ا, ى/ي and ة/ه are treated alike, and tatweel and diacritics are ignored. So "أحمر" and "احمر" find the same dress.
- **Same filters and sort as the category page**: size, colour, price, and a "Category" filter such as "Shirts · Men" when results fall in more than one category. The term stays in the URL: `/en/search?q=linen&sub=men.shirts&sort=price-asc`.
- **No results**: "No results for '…'", three tips (spelling, fewer words, the other language), and links to Women, Men and Kids.
- **Too short**:
  - From the header, an empty search does nothing, and 1 character shows "Enter at least 2 characters" (built in J-01).
  - Opening `/en/search?q=a` directly shows the same hint, and no search runs.
- **Search pages are `noindex`**, so search engines don't index result pages.

## Try it

```powershell
npm.cmd run dev
```

Then open:
- http://localhost:3001/en/search?q=linen
- http://localhost:3001/ar/search?q=احمر
- http://localhost:3001/en/search?q=tuxedo (no results)

If 3001 doesn't respond, use 3000: Daily Wear is on 3001 only while your other project holds 3000. You can also type in the header search box.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/search/page.tsx](../../src/app/[locale]/(store)/search/page.tsx) | Search route: reads `q`, shows the hint when it's too short, otherwise the results |
| [src/lib/search.ts](../../src/lib/search.ts) | Search rules shared by the page, the API and the database query: tidy the term, minimum 2 characters, split into words, fold Arabic spellings, word-start matching |
| [src/lib/search.test.ts](../../src/lib/search.test.ts) | Unit tests for those rules |
| [src/components/store/listing/NoSearchResults.tsx](../../src/components/store/listing/NoSearchResults.tsx) | The no-results block: term, tips, department links |
| [e2e/j03-search.spec.ts](../../e2e/j03-search.spec.ts) | Browser tests for every J-03 step and edge case |

## Changed (made reusable for search)

| File | Change |
|---|---|
| [src/server/listing.ts](../../src/server/listing.ts) | New `ListingScope`: a listing is either `{ kind: "category" }` or `{ kind: "search", term }`. New `searchProductIds(term)` runs one SQL query that folds Arabic spellings on both sides, then matches each word. `getListingFacets` and `getListing` take a scope, so filters, sort and pages work the same for both |
| [src/app/api/listing/route.ts](../../src/app/api/listing/route.ts) | Also answers `?q=linen&size=M…` |
| `CategoryBrowser.tsx` → [ListingBrowser.tsx](../../src/components/store/listing/ListingBrowser.tsx) | Renamed, since it now serves search too. New props: `scope` (what to ask the API for), `keep` (URL parameters to keep, such as `q`), and `empty` (custom "nothing found" content) |
| [CategoryPage.tsx](../../src/components/store/listing/CategoryPage.tsx) | Now also exports `ListingResults` (loads the first results for any scope) and `ListingSkeleton`, which the search page reuses |
| `FilterPanel`, `ActiveFilters` | The subcategory filter uses facet `key`s. These are plain slugs on department pages (`?sub=dresses`) and `department.slug` on search (`?sub=men.shirts`), because subcategory names repeat across departments |
| [layout.ts](../../src/components/store/listing/layout.ts) | The mobile header is now two rows (title and count, then Filter and Sort), so long titles like "Results for 'linen shirt'" get the full width. Desktop still has one row |
| `messages/*.json` | New `searchPage` section. Arabic uses «…» quotes |

## Decisions and known limits

- **Colours are searched**, which goes beyond the PRD (names, descriptions, categories). Colour is one of the most common things people search a clothing store for.
- **Order is Newest first**, like the category page. There is no "best match" ordering; the PRD only asks for newest and price.
- **The search runs as plain SQL**: a regular-expression match over a few text columns. That's fine for one store's catalog of hundreds of products. With many thousands, we'd add a PostgreSQL full-text or trigram index.
- **No spelling correction or synonyms yet.** "dres" doesn't find "dress", and "تيشرت" doesn't find "تيشيرت". The tips cover this for now.
- **The header search box doesn't show the current term** on the results page. The page has its own search box holding it.
- **The PRD's analytics event** "search, with result count" isn't sent. There's no analytics set up yet; it will come with whichever journey adds analytics.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (15 unit tests) · `npm.cmd run test:e2e` (25 browser tests: 8 J-01, 10 J-02, 7 J-03). All pass.
