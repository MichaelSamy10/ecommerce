# J-04 · View a product and add to cart

Branch `journey/j04-product-page` · PRD: J-04, S-01, S-05, S-06, FR-007, FR-008, FR-009 (and the cart storage part of FR-010)

## What's new

- **Product page** at `/en/p/tie-waist-linen-trousers` and `/ar/p/…`. Every product card in the store now opens a real page.
  - It shows the name, the price (with the crossed-out compare price on sale) and "VAT included".
  - Below that: colour swatches, size buttons, quantity, Add to cart, a delivery and returns note, the description, and material and care.
  - A "Final sale" note replaces the returns line when a product is final sale. The knit cardigan is set that way in the seed.
  - Desktop has a breadcrumb (Home / Women / Dresses / product). The page sits on white, as in the design.
- **Photos**:
  - Mobile: full-width photos you swipe, with a "1 / 3" counter.
  - Desktop: thumbnails beside a large photo.
  - Tapping a photo opens a full-screen zoom view. Click to zoom in on a spot, move the mouse to pan, and click again to zoom out.
  - Picking a colour jumps to that colour's photo.
- **Stock per colour and size** (FR-007):
  - Sold-out sizes are crossed out and can't be picked.
  - A size with 5 or fewer left says "Only 2 left"; others say "In stock".
  - If the chosen colour has nothing left, the button reads "Out of stock".
- **Add to cart** (FR-009):
  - Without a size, it shows "Choose a size first" under the sizes and adds nothing.
  - The quantity can't go above the stock: you get "Only 2 available in this size".
  - The server checks the stock again on every add, counting what's already in your cart:
    - With 2 in stock and 1 in the cart, asking for 2 adds 1 and says "Only 2 available, so we added 1".
    - Asking again says "they're all in your cart".
  - On success: "Added to cart" with a **View cart** link, and the **cart count in the header** goes up at once, on mobile and desktop.
- **The cart is saved** in the database. A guest's cart is tied to a random token in a secure, http-only cookie kept for 30 days (FR-010). It survives reloads and closing the browser.
- **Size guide** (S-06, FR-008): opens a chart for the product's type (women's dresses, women's tops, men's shirts, kids…) in centimetres, with how-to-measure tips. The link is hidden for product types without a chart.
- **For search engines**: a product title and description, hreflang alternates, and Product structured data (price in EGP and in-stock status).
- **Removed or unpublished products** show "This product is no longer available" (S-24), and that page is `noindex`. Unknown links show the usual 404 page.

## Try it

**Restart your dev server first** (Ctrl+C, then `npm.cmd run dev`). This journey adds database tables, and a server that was already running still has the old database client loaded.

Then open:
- http://localhost:3001/en/p/tie-waist-linen-trousers. Pick L to see "Only 2 left", and try adding 3.
- http://localhost:3001/ar/p/tie-waist-linen-trousers
- http://localhost:3001/en/p/long-lace-dress (sold out)

## Database

New migration `20261224103627_cart_and_size_charts`:

| Table | What it holds |
|---|---|
| `size_charts` | One chart per product type: the measurement columns and one row of cm values per size |
| `carts` | One cart per guest token (and later per customer, J-08) |
| `cart_items` | Variant, quantity, and the price when it was added (J-05 uses that price for "Price changed") |

The seed now creates 9 size charts and clears carts on every re-run.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/p/[slug]/page.tsx](../../src/app/[locale]/(store)/p/[slug]/page.tsx) | Product route: data, metadata, breadcrumb, structured data, and the "no longer available" page |
| [src/server/product.ts](../../src/server/product.ts) | `getProduct(slug)` returns the product, its photos, colours, sizes, stock per variant and size chart, in both languages, cached for a minute at most |
| [src/server/cart.ts](../../src/server/cart.ts) | Cart cookie (read, create, refresh for 30 days) and `getCartCount()` for the header |
| [src/server/cart-actions.ts](../../src/server/cart-actions.ts) | `addToCart(variantId, quantity)` server action: rechecks the product and stock, adds only what's left, then refreshes the header count |
| [src/lib/stock.ts](../../src/lib/stock.ts) | Stock rules shared by the page and the cart: "Only N left" at 5 or fewer, available = on hand − reserved, how many can still be added |
| [src/components/store/product/ProductView.tsx](../../src/components/store/product/ProductView.tsx) | The interactive part: colour, size, stock message, quantity, Add to cart and its messages |
| [src/components/store/product/ProductGallery.tsx](../../src/components/store/product/ProductGallery.tsx) | Swipe gallery (mobile), thumbnails (desktop), and the zoom view |
| [src/components/store/product/SizeGuide.tsx](../../src/components/store/product/SizeGuide.tsx) | "Size guide" link and the chart dialog |
| [src/components/store/product/ProductInfo.tsx](../../src/components/store/product/ProductInfo.tsx) | Name and price; delivery and returns note, final sale, description, material and care |
| [e2e/j04-product-page.spec.ts](../../e2e/j04-product-page.spec.ts) | 10 browser tests for every J-04 step and edge case |
| [src/lib/stock.test.ts](../../src/lib/stock.test.ts) | Unit tests for the stock rules |

## Changed

| File | Change |
|---|---|
| [SiteHeader.tsx](../../src/components/store/SiteHeader.tsx) | The cart badge shows the real count. It streams in after the prerendered header, so pages stay fast |
| [settings.ts](../../src/server/settings.ts) | Also returns the return window (14 days), shown on the product page |
| [Icon.tsx](../../src/components/ui/Icon.tsx) | New icons: ruler, check, plus, minus, zoom |
| `prisma/schema.prisma`, `prisma/seed.ts` | Size charts and cart tables; sample charts; the knit cardigan is final sale |
| `messages/*.json` | New `productPage` and `sizeGuide` sections |

## Decisions and known limits

- **View cart leads to the 404 page for now.** The cart page itself is J-05.
- **The note after adding sits under the button**, as in the design, rather than a floating toast.
- **The mobile header is the normal one** (menu, search, logo, language, cart). The design shows a back arrow on the product page; your phone's Back does the same, and the menu stays one tap away.
- **Stock on the page can be up to a minute old.** This keeps pages fast. It never lets you overbuy, because Add to cart always checks the live stock.
- **Colour isn't in the URL**, so a shared link opens on the first colour in stock.
- **The PRD's `add_to_cart` analytics event** isn't sent yet; there's no analytics set up.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (20 unit tests) · `npm.cmd run test:e2e` (35 browser tests: 8 J-01, 10 J-02, 7 J-03, 10 J-04). All pass.
