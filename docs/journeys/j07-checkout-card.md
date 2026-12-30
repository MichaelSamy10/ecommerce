# J-07 · Checkout with card

Branch `journey/j07-checkout-card` · PRD: J-07, S-09, S-10, S-11, FR-015, FR-016, FR-017, FR-025 · Gateway: **Paymob**

## What's new

- **Card can be chosen** on Payment and review, next to cash on delivery.
  - The button follows the choice: **Place order** for cash on delivery, **Pay now** for card.
  - Card only shows when the store has it on (settings) and the four Paymob keys are set. Otherwise it is greyed out: "Card payments aren't available right now."
  - Above the COD limit, card is now the way to pay, so a large order can still be placed.
- **Pay now** goes to **Paymob's secure payment page** (S-10). The card number, 3-D Secure and the bank's checks all happen there; card details never reach our site (A3, C2).
  - Before leaving, the order is made as **Payment pending**, with its units held, so no one else can buy them while the shopper pays.
  - **The cart is kept** until the payment goes through.
- **Coming back from Paymob**:
  - **Paid** → the confirmation page, now with "Paid by card". The order is **Placed** and **Paid**, and its items leave the cart. Anything added to the cart while paying stays. The confirmation email and the store alert go out now (not before), saying it is paid and there's nothing to collect.
  - **Declined or cancelled** → back to Payment and review with "**Payment didn't go through. You were not charged.** Your cart is saved. Try again, or choose cash on delivery." Card stays chosen. The failed order is cancelled and its units are free again.
  - **Not confirmed yet** → the confirmation page says "**Confirming your payment**", checks again every 5 seconds, and changes to "Thank you" as soon as Paymob confirms. After 2 minutes it adds a reassuring note.
- **15-minute limit** (FR-017): a card order Paymob hasn't confirmed within 15 minutes is cancelled and its units released. Paymob's own payment page expires at the same time.
- **Every result is checked.** Paymob sends the result twice: to our server, and with the shopper's browser. Each carries a signature (HMAC-SHA512 with the store's secret). Anything without a valid signature is ignored (FR-015, NFR-005). The signature doesn't cover our own reference, so the result must also carry the Paymob order id saved when that payment started. Otherwise one paid link could be reused to mark another order paid.
- **One payment per checkout:**
  - Results can arrive in any order, or twice: each is applied once.
  - Going **Back** from Paymob and tapping Pay now again reopens the same payment, as long as the cart, total and address are the same. Switching to cash on delivery cancels the waiting card order first, so its units aren't held twice.
- **A new `Payment` table** records each card payment: our reference, Paymob's ids, the amount and the result. Of the card, only its type and last 4 digits are kept.
- **Declined, then accepted on the same Paymob page:** the order is placed after all, if its units are still free and the shopper hasn't ordered another way from that cart.
- **Money taken for an order that can't go ahead** (paid after it expired, paid after switching to cash on delivery, or a wrong amount): the order stays Cancelled but is marked Paid. A note says "refund needed", and the confirmation page says the order was cancelled and a refund is on its way. Refunds themselves come with J-13 and J-20; until then the store makes them in the Paymob dashboard.

## Setting up Paymob (needed before card works on your PC)

1. Create a merchant account at paymob.com. It starts in **test mode**, which uses test cards and never charges real money.
2. In the Paymob dashboard, find these four values (under Settings / Developers):
   - the **secret key**
   - the **public key**
   - the **HMAC secret**
   - the **integration ID** of the online card payment integration (a number)
3. Add them to `.env.local` yourself (not in the chat), then restart the dev server:

   ```
   PAYMOB_SECRET_KEY="..."
   PAYMOB_PUBLIC_KEY="..."
   PAYMOB_HMAC_SECRET="..."
   PAYMOB_CARD_INTEGRATION_ID="..."
   ```

4. Pay with one of Paymob's **test cards** (listed in their dashboard and docs).

On your PC, Paymob can send the shopper back but can't reach your server with its own notification, because `localhost` isn't on the internet. The return through the browser is enough to finish the order. On the live site both arrive.

## Try it

**Restart your dev server first.** This branch adds a database migration (already applied to your local database) and a new Prisma client.

Without Paymob keys, you'll see card greyed out as "not available". That shows the option switching off. To pay, add the keys as above, then:

1. Add something to the cart, check out, pick **Card**, and press **Pay now**.
2. Pay with a test card → you land on the confirmation page with "Paid by card", and the cart is empty.
3. Try again with a card that Paymob declines → you're back on the review page with the message, and the cart is still there.
4. In Prisma Studio: `Order` (status, `paymentStatus`, `paymentExpiresAt`), `Payment`, `OrderEvent`, and `stockReserved` on the variant.

## New files

| File | What it is |
|---|---|
| [src/server/paymob.ts](../../src/server/paymob.ts) | Talks to Paymob: creates the payment, builds the payment page link, reads the result |
| [src/lib/paymob-hmac.ts](../../src/lib/paymob-hmac.ts) | Checks Paymob's signature: the 20 fields in Paymob's order, HMAC-SHA512, compared in constant time |
| [src/lib/paymob-hmac.test.ts](../../src/lib/paymob-hmac.test.ts) | Unit tests, including Paymob's own example from their docs |
| [src/server/payments.ts](../../src/server/payments.ts) | What a result does to an order: paid, failed, expired, replaced, paid late. Each change locks the order first |
| [src/app/api/payments/paymob/route.ts](../../src/app/api/payments/paymob/route.ts) | Paymob's server notification (POST) |
| [src/app/api/payments/paymob/return/route.ts](../../src/app/api/payments/paymob/return/route.ts) | Where Paymob sends the shopper back (GET), then on to confirmation or review |
| [src/components/store/checkout/PaymentChoice.tsx](../../src/components/store/checkout/PaymentChoice.tsx) | The two payment options, and the shared choice the button reads |
| [src/components/store/checkout/RefreshWhilePending.tsx](../../src/components/store/checkout/RefreshWhilePending.tsx) | Re-checks the confirmation page every 5 seconds while a payment is confirming |
| [prisma/migrations/20261229160000_card_payments/](../../prisma/migrations/20261229160000_card_payments/migration.sql) | The `payments` table and `orders.payment_expires_at` |
| [e2e/fake-paymob.mjs](../../e2e/fake-paymob.mjs) | A stand-in for Paymob, used only by the tests, with Pay / Decline buttons and signed callbacks |
| [e2e/j07-checkout-card.spec.ts](../../e2e/j07-checkout-card.spec.ts) | 12 browser tests (see Checks) |

## Changed

| File | Change |
|---|---|
| [src/server/checkout-actions.ts](../../src/server/checkout-actions.ts) | `placeOrder` takes card: Payment pending, cart kept, opens Paymob; reuses a waiting payment; cancels it if Paymob can't be reached |
| [src/components/store/checkout/PlaceOrderButton.tsx](../../src/components/store/checkout/PlaceOrderButton.tsx) | Place order / Pay now, the new messages, works again after Back |
| [src/app/[locale]/(store)/checkout/review/page.tsx](../../src/app/[locale]/(store)/checkout/review/page.tsx) | Card option, "Payment didn't go through" banner |
| [src/app/[locale]/(store)/checkout/confirmation/page.tsx](../../src/app/[locale]/(store)/checkout/confirmation/page.tsx) | "Confirming your payment", "Paid by card", paid-after-expiry note |
| [src/server/orders.ts](../../src/server/orders.ts) | Payment status on the order; an expired card order is cancelled when its page is opened |
| [src/emails/order-confirmation.tsx](../../src/emails/order-confirmation.tsx), [store-order-alert.tsx](../../src/emails/store-order-alert.tsx) | "Paid by card" wording for card orders |
| [prisma/schema.prisma](../../prisma/schema.prisma) | `Payment` model, `Order.paymentExpiresAt` |
| [playwright.config.ts](../../playwright.config.ts) | Starts the fake Paymob and points the test server at it |
| `messages/*.json` | New checkout, confirmation and email strings; "coming soon" removed |
| `.env.example` | The four Paymob settings |

## Decisions and known limits

- **Paymob** was your choice. It is the most used Egyptian gateway, and takes Visa, Mastercard and Meeza. Stripe, the only payment option in Vercel's Marketplace, doesn't take Egyptian businesses or Meeza.
- **The 15-minute limit is checked when someone checks out or opens the order's page**, not by a timer. So an abandoned card order holds its units until the next checkout (on any product), and product pages may show one fewer in stock until then. A scheduled clean-up can come with the admin journeys.
- **Refunds are not in this journey.** They come with cancelling (J-13), processing orders (J-20) and returns (J-21).
- **Paymob's addresses** default to `https://accept.paymob.com` (API) and `https://eg.checkout.paymob.com` (payment page). Both can be changed with `PAYMOB_API_URL` and `PAYMOB_CHECKOUT_URL`. The API address came from a third-party example, because Paymob's own page didn't show it, so check it with your first test payment.
- **Wallets and instalments** that Paymob also offers are out of scope (PRD non-goals). Only the card integration is used.
- **Check with the first Paymob test payment** that Paymob sends the same order id when the payment starts (`intention_order_id`) and in its result (`order.id`). The tests use a fake Paymob that does. If the real ids differed, payments would stay on "Confirming your payment" and expire.
- **The store isn't emailed when a refund is needed.** It is noted on the order and in the server log only.
- **Going live** needs, before deploying: the database migration applied to the online database, and the four Paymob keys added to Vercel as secrets (see [deployment.md](../deployment.md)). Use test keys first, live keys when the store is ready.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (41 unit tests) · `npm.cmd run test:e2e` (61 browser tests: 8 J-01, 10 J-02, 7 J-03, 10 J-04, 8 J-05, 6 J-06, 12 J-07). All pass.

The J-07 tests use a fake Paymob, never the real one, and cover:

- a paid card order: Payment pending on the payment page, then Placed and Paid, the unit held, the cart emptied;
- the shopper's return alone finishing the order, and a repeated callback changing nothing;
- a declined card: back to review with the cart kept and the unit freed, then cash on delivery from the same cart;
- "Confirming your payment" turning into "Thank you" when Paymob confirms later;
- Back from the payment page reopening the same payment, and an unpaid order expiring after 15 minutes;
- Paymob unreachable: the order undone, nothing charged;
- forged callbacks without a valid signature being ignored;
- a real paid link reused on another order: ignored;
- a card declined and then accepted: the order placed, or marked for refund if the shopper already chose cash on delivery;
- a wrong amount: never placed, marked for refund, and the shopper told;
- items added while paying staying in the cart, and an old return link leaving a newer cart alone.

The tests buy the pleated chiffon dress, the belted midi dress and the wide cotton trousers, and remove their orders afterwards.
