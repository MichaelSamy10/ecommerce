# J-13 · Cancel an order

Branch `journey/j13-cancel-order` · PRD: J-13, S-20, S-25, FR-023, FR-025

## What's new

- **Cancel order** on the order page, while the order is Placed or Confirmed. A window asks for a reason and to confirm. Works for guests too, through Track order.
- The order becomes Cancelled, its units are for sale again, and a **cancellation email** goes out in the language of the order.
- **Card orders are refunded in full** through Paymob, straight away. The order page and the email say so.
- **Once shipped,** the button is gone and the page says to refuse the delivery or request a return.

## Try it

Place a cash order, tap Track order on the confirmation page, then Cancel order.

## New files

| File | What it is |
|---|---|
| [src/components/store/order/CancelOrder.tsx](../../src/components/store/order/CancelOrder.tsx) | The button and its window |
| [src/server/order-actions.ts](../../src/server/order-actions.ts), [cancel-order.ts](../../src/server/cancel-order.ts) | Cancelling, also used by the store in J-20 |
| [src/server/refunds.ts](../../src/server/refunds.ts) | Card refunds, also used in J-20 and J-21 |
| [src/emails/order-update.tsx](../../src/emails/order-update.tsx), [src/server/order-update-email.tsx](../../src/server/order-update-email.tsx) | Short emails about one order |
| [e2e/j13-cancel-order.spec.ts](../../e2e/j13-cancel-order.spec.ts) | Tests, with refunds sent to the fake Paymob |

## Decisions and known limits

- **A refund that fails doesn't stop the cancellation.** The order stays marked Paid and the shopper reads "We'll refund your card payment". The store tries again from the admin panel (J-20).
- **No answer from Paymob is not a failure:** the money may have been sent, so it is never sent twice by itself. Someone checks the Paymob dashboard first.
- **Not tried with the real Paymob yet.** Their pages differ on how a refund signs in: [Oman's](https://docs.oman.paymob.com/docs/refund-transaction) uses the secret key, as we do; [Egypt's](https://docs.paymob.com/docs/refund-transaction) shows an older token. Do one test payment and cancel it before offering card payment. Paymob also needs enough balance in the account to refund.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 71 unit tests and 96 browser tests.
