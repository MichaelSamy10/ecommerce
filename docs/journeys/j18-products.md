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

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 83 unit tests and 111 browser tests.
