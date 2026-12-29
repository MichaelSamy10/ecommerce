# J-20 · Process an order

Branch `journey/j20-orders` · PRD: J-20, S-31, S-32, S-25, FR-030, FR-035

## What's new

- **Orders** (`/en/admin/orders`): a tab for each status with its count, search by order number, name or mobile, and dates. Placed orders come oldest first.
- **One order:** items, customer with tap-to-call, address, payment, notes and the full history with who did what and when.
- **Only the next step is offered:** Confirm → Mark shipped (with the courier's tracking number) → Mark delivered → Cash collected, for cash orders. The customer gets an email when it is confirmed, shipped and delivered.
- **Cancel order**, before delivery, with a reason: the items go back on sale, a card payment is refunded and the customer gets an email.
- **Refunds that didn't go through** show at the top of the order, with a button to send them again. If Paymob gave no clear answer, the page first asks what its dashboard says, so nobody is refunded twice.
- **Packing slip** to print, always in Arabic, with the cash to collect.
- The new-order email to the store now links to the order in the panel.

## Try it

Place a cash order in the store, sign in at `/en/admin`, open To confirm on the dashboard, then the order.

## New files

| File | What it is |
|---|---|
| `src/app/[locale]/admin/(panel)/orders/` | The list, one order, and its packing slip |
| [src/components/admin/orders/](../../src/components/admin/orders/) | Next step, cancel, refund and note |
| [src/components/admin/Tabs.tsx](../../src/components/admin/Tabs.tsx), [PrintButton.tsx](../../src/components/admin/PrintButton.tsx) | Shared by the next admin pages |
| [src/server/admin/order-detail.ts](../../src/server/admin/order-detail.ts), [order-actions.ts](../../src/server/admin/order-actions.ts) | Reading and changing one order |
| [e2e/j20-orders.spec.ts](../../e2e/j20-orders.spec.ts) | Tests |

## Decisions and known limits

- **Stock:** an order's units are reserved until it is marked Shipped, then they leave the stock. Cancelling after that puts them back.
- **Two people on one order:** a step that was already done elsewhere is refused, and the page shows how the order is now.
- **Orders waiting for a card payment** can't be cancelled by hand: they are cancelled by themselves after 15 minutes.
- **A tracking number** can't be changed after Mark shipped. Add a note with the right one.
- **Automatic lines in the history**, such as refunds, are in English in both languages.
- **Returns can't be handled in the panel:** customers can ask for one (J-14) and the dashboard counts them, but the page to approve and refund them (J-21) isn't built. Settings (J-22) and customers (J-23) aren't either.
- **Refunds were tested with a stand-in for Paymob**, not the real one yet.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 86 unit tests and 120 browser tests.
