# J-18 · Add or edit a product

Branch `journey/j18-products` · PRD: J-18, S-28, S-29, FR-028

## What's new

- **Products** (`/en/admin/products`): photo, name, category, price, stock and status, with search by name or SKU, filters, and Publish or Unpublish on each line.
- **The product editor:** English and Arabic tabs, category, price, price before sale, size guide, final sale, photos, colours and sizes.
- **Colours and sizes make the rows:** 2 colours and 4 sizes give 8 rows, each with its SKU and stock. SKUs are suggested from the name and can be changed.
- **Photos:** upload several, drag to order (the first is the main one), say which colour each shows. A photo that fails has its own Retry.
- **Save draft** works with an unfinished product. **Publish** needs both names, a price, a photo, a colour and a size, and marks what is missing.
- Leaving with unsaved changes asks "Discard changes?".

## Try it

Sign in at `/en/admin`, open Products → Add product.

## New files

| File | What it is |
|---|---|
| `src/app/[locale]/admin/(panel)/products/` | The list, a new product, and the editor |
| [src/components/admin/products/](../../src/components/admin/products/) | The editor and its parts |
| [src/lib/product-form.ts](../../src/lib/product-form.ts) | The rules, shared by the editor and the server |
| [src/server/admin/products.ts](../../src/server/admin/products.ts), [product-actions.ts](../../src/server/admin/product-actions.ts) | Reading and saving |
| `src/app/api/media/[id]/route.ts` | Shows uploaded photos. Photos of returns only open for admins |
| [src/components/admin/FilterBar.tsx](../../src/components/admin/FilterBar.tsx), [Pager.tsx](../../src/components/admin/Pager.tsx), [useUnsaved.tsx](../../src/components/admin/useUnsaved.tsx) | Shared by the next admin pages |
| [e2e/j18-products.spec.ts](../../e2e/j18-products.spec.ts) | Tests |

## Database

`20261230040000_product_published_at`: when a product was first on the store. "New in" goes by that day.

## Decisions and known limits

- **A product's address** comes from its English name and stays the same once it has been published, so shared links keep working.
- **A colour or size in an open order** can't be removed until that order is shipped or cancelled.
- **Stock is never overwritten by an old page:** if it changed since the editor was opened, the editor says so.
- **Photo descriptions** for screen readers are made from the name and colour.
- **"Discard changes?"** covers links and closing the tab, not the browser's Back button.
- Categories and size guides are still set in the database, as the PRD plans for version 1.

## Every input of the form

What each input on **Add product** (`/en/admin/products/new`) does. The same form edits a product.

### Name and description

One tab for English, one for Arabic.

| Input | Required | What it does |
|---|---|---|
| Name | Yes, in both languages (up to 120 characters) | The title on the product page, product cards, cart and emails. The page address comes from the English name, e.g. `/p/wide-linen-dress`. After the first publish the address never changes, even if you rename the product. |
| Description | No | The "Description" text on the product page |
| Material and care | No | The "Material and care" section on the product page |

### Photos

| Input | What it does |
|---|---|
| Add photos | JPG, PNG or WebP, 5 MB each, 12 at most. At least one is needed to publish. |
| Order (drag or arrows) | The first photo is the main one, shown on product cards |
| Colour shown in photo | Links the photo to a colour: choosing that colour on the product page shows its photos. "Any colour" shows it for every colour. |

### Colours

| Input | What it does |
|---|---|
| Colour shown | The swatch shoppers click on the product page |
| Colour in English / in Arabic | The colour's name in each language. Both required. The English name uses English letters. A colour can't be added twice. |

At least one colour is needed.

### Sizes

Type a size and press **Add size**, or use a preset: Women XS–XL, Men S–XXL, Kids 4Y–10Y. At least one size is needed.

### SKU and stock

One row for every colour and size.

| Input | What it does |
|---|---|
| SKU | The stock code of that colour and size, e.g. `WLD-OLI-M`. Suggested from the name, colour and size, and you can change it. Saved in capitals. Each SKU must be unique across the store. |
| In stock | How many pieces you have: a whole number, 0 or more. At 0 that size shows "Out of stock". The Inventory page edits the same number. |

### Category and price

| Input | Required | What it does |
|---|---|---|
| Category | Yes | Where the product is listed, e.g. Women → Dresses |
| Price (EGP) | Yes, above 0 | The selling price |
| Price before sale (EGP) | No | Must be higher than the price. When filled, the store shows it crossed out next to the price, as a sale. |
| Size guide | No | Which size chart opens from the product page (women's dresses, men's tops…), or none |
| Final sale | No | When ticked, the product can't be returned, and the product page says so |

### Buttons

| Button | What it does |
|---|---|
| Save draft | Saves without putting the product on the store |
| Save / Publish | Puts it on the store. Every rule above is checked first, and each problem shows next to its field. |
| Delete draft | Deletes a product that was never published, with its photos, colours and sizes. Can't be undone. |

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 83 unit tests and 111 browser tests.
