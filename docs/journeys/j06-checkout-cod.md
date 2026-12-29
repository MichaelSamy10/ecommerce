# J-06 · Checkout with cash on delivery

> **Changed since:** card payment arrived in J-07 ([j07-checkout-card.md](j07-checkout-card.md)): Card is now a real option, and above the COD limit it is the way to pay.
>
> Also, emails are no longer saved to a `.emails/` folder. They are React Email templates now, previewed with `npm run email:dev`, and only logged until an email service is connected. See [order-emails.md](../order-emails.md).

Branch `journey/j06-checkout-cod` · PRD: J-06, S-08, S-09, S-11, FR-011 to FR-014, FR-016, FR-025

## What's new

- **Step 1, Delivery** at `/en/checkout`. The cart's **Checkout** button now opens it.
  - "Continue as guest" is selected. Sign in sits beside it (sign-in comes in J-09).
  - Fields: full name, mobile, email, governorate, city or area, street, building, plus optional floor, apartment and landmark or notes.
  - **Mistakes are explained** when you leave a field, for example "Enter an 11-digit mobile number starting with 01". Arabic digits (٠١٠…) are accepted and saved as 010….
  - Governorates with delivery turned off are listed as "Aswan (no delivery yet)". Picking one says "We don't deliver here yet".
  - **The delivery fee joins the total as soon as you pick a governorate**: "Delivery · Giza 60 EGP".
  - **Continue to payment** looks disabled until the form is complete. Pressing it anyway shows every error and moves to the first one.
  - The details are saved with your cart. Going back with **Edit** shows them filled in.
- **Step 2, Payment and review** at `/en/checkout/review`:
  - "Deliver to" with Edit, the items, and the order summary.
  - **Cash on delivery** is selected. Card is shown but greyed out as "Card payments are coming soon" (J-07).
  - Above the COD limit (10,000 EGP in settings), cash on delivery is replaced by a note saying why. There is no way to pay until card arrives.
- **Place order**:
  - **Price and stock are checked again**, with the stock locked, so two shoppers can't both buy the last one.
  - Then, in one step, it creates the order, holds its stock (`stockReserved`) and empties the cart.
  - **One tap makes one order**: the button is disabled while it works. Each review page sends its own key, so a double tap, a resent request or a Retry finds the order already made.
  - If something sold out meanwhile, you go back to the cart with "Some items are no longer available…" and the line flagged.
  - If the price or fee changed, the new total is shown and you place the order again.
  - If the connection fails: "We couldn't place your order. Nothing was charged." with **Retry**.
- **Confirmation page**:
  - "Thank you, we've got your order", the order number (**#100031**…), "We'll call you on 010… to confirm" and the email it was sent to.
  - An order status track (Placed → Confirmed → Shipped → Delivered), the summary with "Total · Cash on delivery", and the delivery address.
  - A "Save your details" box with Create account, then Track order and Continue shopping.
  - The page link carries a secret, random code, so only the shopper can open it. It is `noindex` and never sent on as a referrer.
- **Order numbers** come from a database sequence starting at 100001 (after the sample orders), so they never repeat.
- **Emails**: the shopper gets a confirmation in the language they used (HTML and plain text). The store gets a new-order alert in English. No email service is connected yet, so emails are **saved as files in `.emails/`** in the project folder (not committed) and logged with the address partly hidden.
- Every order records its first event ("placed by customer"), the start of the history the admin will see when processing orders (J-20).

## Try it

**Restart your dev server first.** This branch adds a database migration (already applied to your local database) and a new Prisma client.

1. Add something to the cart, then open http://localhost:3001/en/cart and press **Checkout**.
2. Try a wrong mobile number and pick Aswan to see the errors. Then fill it in with Giza and continue.
3. Press **Place order**. You get the order number.
4. Open the newest file in `.emails/` to read the confirmation email.
5. In Prisma Studio, see the new rows in `Order`, `OrderItem` and `OrderEvent`, and `stockReserved` gone up on the variant.
6. Try it in Arabic too: http://localhost:3001/ar/checkout

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/checkout/page.tsx](../../src/app/[locale]/(store)/checkout/page.tsx) | Step 1 route. An empty or blocked cart goes back to the cart |
| [src/app/[locale]/(store)/checkout/review/page.tsx](../../src/app/[locale]/(store)/checkout/review/page.tsx) | Step 2: Deliver to, items, payment method, terms, Place order |
| [src/app/[locale]/(store)/checkout/confirmation/page.tsx](../../src/app/[locale]/(store)/checkout/confirmation/page.tsx) | Confirmation page, opened with `?order=<secret>` |
| [src/components/store/checkout/CheckoutParts.tsx](../../src/components/store/checkout/CheckoutParts.tsx) | Shared pieces: the step bar, the page frame and the summary box |
| [src/components/store/checkout/DeliveryForm.tsx](../../src/components/store/checkout/DeliveryForm.tsx) | The delivery form, with errors on leaving a field and a live fee |
| [src/components/store/checkout/PlaceOrderButton.tsx](../../src/components/store/checkout/PlaceOrderButton.tsx) | Place order: one order per tap, Retry, and what to do with each answer |
| [src/lib/checkout.ts](../../src/lib/checkout.ts) | Delivery form rules (shared by the form and the server), mobile clean-up |
| [src/lib/checkout.test.ts](../../src/lib/checkout.test.ts) | Unit tests for the rules |
| [src/server/checkout.ts](../../src/server/checkout.ts) | Shipping zones, payment settings, the COD rule, saved delivery details |
| [src/server/checkout-actions.ts](../../src/server/checkout-actions.ts) | `saveDelivery` and `placeOrder` server actions |
| [src/server/orders.ts](../../src/server/orders.ts) | Reading an order by its secret, and the address lines |
| [src/server/email.ts](../../src/server/email.ts) | `sendEmail()`: writes to `.emails/` for now. Connecting a provider later only changes this file |
| [src/server/order-emails.ts](../../src/server/order-emails.ts) | The order confirmation and the store alert |
| [prisma/migrations/20261224150000_checkout_orders/](../../prisma/migrations/20261224150000_checkout_orders/migration.sql) | Order number sequence, order secret and key, cart delivery details, `order_events` |
| [e2e/j06-checkout-cod.spec.ts](../../e2e/j06-checkout-cod.spec.ts) | 6 browser tests (see Checks) |

## Changed

| File | Change |
|---|---|
| [prisma/schema.prisma](../../prisma/schema.prisma) | `Order`: number from a sequence, `accessToken`, `checkoutKey`, `events`. `Cart.delivery`. New `OrderEvent` |
| [prisma/seed.ts](../../prisma/seed.ts) | Moves the order number sequence past the sample orders |
| [src/app/[locale]/(store)/cart/page.tsx](../../src/app/[locale]/(store)/cart/page.tsx) | Shows the "no longer available" notice when sent back from Place order |
| [src/i18n/navigation.ts](../../src/i18n/navigation.ts) | `redirect()` is typed as never returning |
| [routes.ts](../../src/lib/routes.ts) | Review, confirmation and sign-up routes |
| `messages/*.json` | New `checkout`, `confirmation`, `address`, `email` and `cartNotice` sections |
| `.gitignore` | `.emails/` |

## Decisions and known limits

- **Card is "coming soon"** until J-07.
- **These links lead to the 404 page for now**: Sign in (J-09), Create account (J-08), Track order (J-12), and the terms and returns policy. No journey covers the policy pages; their text needs the legal review the PRD mentions.
- **Emails are files, not sent.** There is no retry yet, and no store alert until the store email is set in settings (it is empty in the seed, so the alert is only logged).
- **The confirmation link uses `?order=`** rather than `/confirmation/<code>`. That keeps the page fast to load with this Next.js version.
- **The normal header stays during checkout**, the same choice as the earlier journeys.
- **Desktop layout is my own**: the design has mobile checkout only. Desktop puts the summary in a column beside the form.
- Reserved stock is given back when an order is cancelled. That comes with cancelling an order (J-13) and processing orders (J-20).

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (29 unit tests) · `npm.cmd run test:e2e` (49 browser tests: 8 J-01, 10 J-02, 7 J-03, 10 J-04, 8 J-05, 6 J-06). All pass, also when run three times in a row (147 of 147).

The J-06 tests cover:

- the form errors, Aswan, and the Giza fee in the total;
- a full guest order: review contents, order number, stock held, cart emptied, email file written;
- a double tap making one order;
- a sold-out item sending you back to the cart;
- checkout in Arabic, with Arabic digits in the mobile number;
- an empty cart and unknown order links.

The tests buy the wide cotton trousers and remove their orders afterwards.
