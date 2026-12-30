# J-12 · Track an order

Branch `journey/j12-track-order` · PRD: J-12, S-12, S-19, S-20, FR-022

## What's new

- **Track your order** (`/en/track`, from the footer and the mobile menu): the order number and mobile open the order. Wrong details show "We couldn't find an order with these details", without saying which is wrong. After 5 failures in 15 minutes it pauses for 15 minutes.
- **My account → Orders** (`/en/account/orders`): the customer's orders with photos, date, total and status. With none, "No orders yet" and Start shopping.
- **The order page** (`/en/order?key=...`): the steps with their dates, the courier's tracking number once shipped, items with photos, totals, address, and how to reach the store.
- **Track order** on the confirmation page, and **View your order** in the confirmation email, now open the order page.

## Try it

Place an order, then use Track your order in the footer with its number and your mobile. Signed in, open My account → Orders.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/track/page.tsx](../../src/app/[locale]/(store)/track/page.tsx), [TrackForm.tsx](../../src/components/store/order/TrackForm.tsx) | Track order |
| [src/app/[locale]/(store)/account/orders/page.tsx](../../src/app/[locale]/(store)/account/orders/page.tsx) | My orders |
| [src/app/[locale]/(store)/order/page.tsx](../../src/app/[locale]/(store)/order/page.tsx) | The order page |
| [src/components/store/order/OrderParts.tsx](../../src/components/store/order/OrderParts.tsx) | Steps, totals, address and status label, shared with the confirmation page |
| [src/server/track-actions.ts](../../src/server/track-actions.ts), [src/lib/track.ts](../../src/lib/track.ts), [src/lib/dates.ts](../../src/lib/dates.ts) | Finding an order; dates in Cairo time with Western digits |
| [e2e/j12-track-order.spec.ts](../../e2e/j12-track-order.spec.ts) | Tests |

## Decisions and known limits

- **One order page for everyone:** its link holds the order's secret, as the confirmation link already did. Anyone with the link can open the order.
- **The pause counts per order number and per mobile,** not per visitor, so people sharing a mobile network don't block each other.
- **Orders made as a guest** don't appear in My orders, unless the account was created from their confirmation page.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 70 unit tests and 91 browser tests.
