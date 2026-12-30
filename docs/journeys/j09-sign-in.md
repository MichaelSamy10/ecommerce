# J-09 · Sign in

Branch `journey/j09-sign-in` · PRD: J-09, S-13, S-07, FR-010, FR-018 (sign-in part)

## What's new

- **Sign in** at `/en/sign-in` and `/ar/sign-in`: email, password with Show / Hide, Forgot password? and Create account. Afterwards the shopper is back on the page they came from.
- **Wrong details** always show "Email or password is incorrect", never which one.
- **Too many tries:** after 5 failures in 15 minutes, sign-in for that email is paused for 15 minutes, and the page says how many are left. A right password clears the count.
- **The cart belongs to the account** (FR-010): it is the same on every device, and it stays there after signing out.
- **Joining carts:** a guest's cart joins the saved one at sign-in. Both sets of items stay and quantities add up. If that is more than the stock, the quantity is lowered and the cart says so.
- **Header:** the account icon (and the line in the mobile menu) opens Sign in for guests. Create account is one tap from there.
- **Checkout:** its Sign in link brings the shopper back to checkout. My account asks guests to sign in instead of signing up.

## Try it

Apply the two new migrations and restart your dev server first (`npx.cmd prisma migrate deploy`, `npx.cmd prisma generate`, `npm.cmd run dev`).

1. Sign in with the account you made in J-08, or create one. Add something to the cart, then sign out: the cart is empty.
2. As a guest, add something else and sign in: both items are in the cart.
3. Add 2 of the linen dress in L while signed in, sign out, add 1 more as a guest and sign in from checkout: the cart opens and shows that only 2 are left.
4. Type a wrong password 5 times, then the right one.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/sign-in/page.tsx](../../src/app/[locale]/(store)/sign-in/page.tsx) | The sign-in page |
| [src/components/store/account/SignInForm.tsx](../../src/components/store/account/SignInForm.tsx) | The form |
| [src/components/store/account/PasswordField.tsx](../../src/components/store/account/PasswordField.tsx) | A password with Show / Hide, moved out of the sign-up form so both use it |
| [src/lib/attempts.ts](../../src/lib/attempts.ts), [src/server/attempts.ts](../../src/server/attempts.ts) | The "5 tries, then 15 minutes" rule, and where it is kept |
| [prisma/migrations/20261229230000_sign_in_attempts/](../../prisma/migrations/20261229230000_sign_in_attempts/migration.sql) | The `sign_in_attempts` table |
| [prisma/migrations/20261229230500_cart_lowered_from/](../../prisma/migrations/20261229230500_cart_lowered_from/migration.sql) | The quantity a cart line had before it was lowered |
| [src/lib/attempts.test.ts](../../src/lib/attempts.test.ts), [e2e/j09-sign-in.spec.ts](../../e2e/j09-sign-in.spec.ts) | Tests |

Changed: `signIn` in [account-actions.ts](../../src/server/account-actions.ts), and `readCartToken` and `mergeGuestCart` in [cart.ts](../../src/server/cart.ts).

## Also changed

- **Lowered quantities at checkout (J-06):** if stock dropped below what is in the cart, checkout used to lower the quantity without a word. It now opens the cart, where the line says so. That message (J-05) now stays until the shopper changes the line; before, it could be gone after one reload.

## Decisions and known limits

- **The screen wasn't in the design files.** It follows the sign-up page.
- **Forgot password? is J-10.** Until then its link opens the 404 page.
- **The pause is per email,** as the PRD says, and works the same for emails without an account, so it doesn't reveal which exist. It also means someone can pause sign-in for an email they know; people already signed in are not affected. There is no limit per visitor or network yet.
- **Tries are counted before the password is checked,** so many sent at once can't get past the limit. Only a hash of the email is stored.
- **A card payment left open as a guest** still takes its items out of the cart after signing in.
- **Header count:** after joining carts it can be above the stock until the cart or checkout is opened.
- **Going live** needs both migrations on the online database before `main` is pushed.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (65 unit tests) · `npm.cmd run test:e2e` (77 browser tests, 9 of them new). All pass.
