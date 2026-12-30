# J-19 · Update stock

Branch `journey/j19-inventory` · PRD: J-19, S-30, FR-029

## What's new

- **Inventory** (`/en/admin/inventory`): every colour and size with its SKU, the number in stock, how many are reserved by open orders, and how many are left to sell.
- **Change a number in the table** and press Save or Enter. The store shows the new availability at once.
- **Search** by name or SKU, and a **Low stock** filter (5 or fewer left to sell). The dashboard's Low stock tile opens it.

## Try it

Sign in at `/en/admin`, open Inventory, type a new number and press Enter.

## New files

| File | What it is |
|---|---|
| `src/app/[locale]/admin/(panel)/inventory/page.tsx` | The page |
| [src/components/admin/StockField.tsx](../../src/components/admin/StockField.tsx) | The number that can be changed in the table |
| [src/server/admin/inventory.ts](../../src/server/admin/inventory.ts), [inventory-actions.ts](../../src/server/admin/inventory-actions.ts) | Reading and saving |
| [e2e/j19-inventory.spec.ts](../../e2e/j19-inventory.spec.ts) | Tests |

## Decisions and known limits

- **"In stock" is what is on the shelf**, with the reserved units still in it. They leave it when their order is marked Shipped.
- **An old page never overwrites a newer number:** if the stock changed meanwhile, nothing is saved and the new number shows.
- **The Low stock filter** lists products on the store only, like the dashboard's count. Drafts are in the full list.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 83 unit tests and 114 browser tests.
