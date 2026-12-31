# J-05 · Manage the cart

Branch `journey/j05-cart` · PRD: J-05, S-07, FR-010, FR-011

## What's new

- **Cart page** at `/en/cart` and `/ar/cart`. The header's cart icon and the "View cart" link on the product page now open it.
  - Each item is a card: photo (in the chosen colour), name (links back to the product), colour and size, a quantity stepper, the line price, and a remove button.
  - The heading shows the count: "Cart (3)".
  - Below the items (a column beside them on desktop): Subtotal, "Delivery: Calculated at checkout", **Checkout** and **Continue shopping**.
- **Changes show at once**: changing a quantity or removing an item updates the line, the subtotal, the heading and the header badge straight away. The server then saves the change and confirms it. If saving fails, a message says so and the cart goes back to what's saved.
- **Quantity can't go above the stock**: "+" stops at the stock left, and shows "Only 2 available" when 5 or fewer are left.
- **Prices and stock are checked again every time the cart opens** (FR-011):
  - **Price changed**: "Price changed to 850 EGP (was 900 EGP)". The new price is used in the subtotal.
  - **Sold out, or removed from the store**: "No longer available. Remove it to continue". The line is greyed out and left out of the subtotal. **Checkout is blocked** until it's removed, with a note explaining why.
  - **Fewer left than in the cart**: the quantity is lowered to what's left and saved, with "Only 2 left, so we lowered the quantity from 5".
- **Empty cart**: "Your cart is empty" with a Continue shopping button.
- **Old carts are cleaned up**: carts nobody has touched for 30 days (their cookie has expired, so no one can open them) are deleted automatically, after a response is sent, whenever a new cart is made. Changing or removing an item counts as a touch and renews the 30 days.
- The cart page is `noindex`.

## Fixed along the way (J-02 filters)

On category and search pages, a ticked filter box could flick back to unticked for a moment until the URL caught up. That made a browser test fail now and then. The page now shows your choice straight away. Two tests were also made sturdier.

## Try it

Restart your dev server if it was running before this branch, then:

1. Add a couple of items from any product page, for example http://localhost:3001/en/p/tie-waist-linen-trousers
2. Open the cart from the header icon or "View cart": http://localhost:3001/en/cart
3. Change quantities and remove items, and watch the subtotal and the header badge change.

To see the flags, edit your cart in Prisma Studio:
- Set an item's `unitPrice` in `CartItem` to something else to see "Price changed".
- Set its `quantity` above the stock to see it lowered.
- Set a variant's `stockOnHand` to 0 to see "No longer available".

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/cart/page.tsx](../../src/app/[locale]/(store)/cart/page.tsx) | Cart route: loads the cart with prices and stock rechecked, plus a loading skeleton |
| [src/components/store/cart/CartView.tsx](../../src/components/store/cart/CartView.tsx) | The cart page itself: heading, line cards with stepper and remove, flags, summary, empty state; instant updates |
| [src/lib/cart.ts](../../src/lib/cart.ts) | Cart types and totals, shared by the server and the page's instant updates |
| [src/lib/cart.test.ts](../../src/lib/cart.test.ts) | Unit tests for the totals |
| [e2e/j05-cart.spec.ts](../../e2e/j05-cart.spec.ts) | 8 browser tests for every J-05 step and edge case. The flags are set up by editing the test's own cart rows |

## Changed

| File | Change |
|---|---|
| [src/server/cart.ts](../../src/server/cart.ts) | `loadCart()` rechecks prices and stock and lowers quantities above the stock; `deleteStaleCarts()` |
| [src/server/cart-actions.ts](../../src/server/cart-actions.ts) | New `updateCartLine` and `removeCartLine` actions. Both only touch lines in the visitor's own cart, cap at the stock, and refresh the page and header count. `addToCart` triggers the 30-day cleanup |
| [ListingBrowser.tsx](../../src/components/store/listing/ListingBrowser.tsx) | The filter flicker fix above |
| [routes.ts](../../src/lib/routes.ts), [Icon.tsx](../../src/components/ui/Icon.tsx) | `routes.checkout`; trash and alert icons |
| `messages/*.json` | New `cartPage` section |

No database changes in this journey.

## Decisions and known limits

- **Checkout leads to the 404 page for now.** The delivery form is J-06.
- **"Price changed" stays until checkout.** It doesn't disappear on its own after one look. J-06 rechecks prices again when the order is placed.
- **The "lowered" note shows once**, on the visit where the quantity was lowered.
- **The cart count includes unavailable lines** until they're removed, so the badge matches what's listed.
- **Desktop layout is my own**: the design only has the mobile cart, so desktop puts the summary in a column beside the items.
- **The mobile header is the normal one**, the same choice as J-04. The design shows a back arrow with "Cart (2)"; here "Cart (2)" is the page heading.
- **The cleanup runs when new carts are made**, not on a timer. A store with steady traffic makes carts often enough. A scheduled job can replace it when the site is deployed.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (24 unit tests) · `npm.cmd run test:e2e` (43 browser tests: 8 J-01, 10 J-02, 7 J-03, 10 J-04, 8 J-05). All pass, also when run three times in a row (129 of 129).
