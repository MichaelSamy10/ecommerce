# J-08 · Sign up

Branch `journey/j08-sign-up` · PRD: J-08, S-14, S-11, S-01, S-25, FR-018 (sign-up part), FR-025, FR-037

## What's new

- **Create an account** at `/en/sign-up` and `/ar/sign-up`: name, email, mobile, password with Show / Hide, and a marketing emails box that starts unticked.
  - Fields are checked as you leave them, with the same name, email and mobile rules as checkout. The password needs 8 characters or more.
  - An email that is already used shows "An account with this email exists." and a Sign in link.
- **After signing up** the shopper is signed in and back on the page they came from, with a "Welcome to Daily Wear! Your account is ready." message. The cart is kept.
- **Header:** the account icon (and the line in the mobile menu) opens Create account for guests, and My account for customers.
- **From the confirmation page:** "Save your details" opens the form with the name, email and mobile filled in from the order, and puts that order on the new account. Customers no longer see the offer.
- **At checkout,** customers don't see the "Continue as guest / Sign in" choice, and their orders are saved on their account.
- **Welcome email** in the language used to sign up. If it fails, the account isn't affected.
- **My account** is a first version: the customer's details and **Sign out**, so there is a way out after signing up. Editing, addresses and orders come in J-11 and J-15.

## Try it

Restart your dev server first: this branch adds a database migration and a new Prisma client.

1. Open a product, add it to the cart, and click the account icon in the header.
2. Create an account. You're back on the product, with the message and your cart.
3. Click the account icon again: your details, and Sign out.
4. As a guest, place an order, then press **Create account** on the confirmation page.
5. Try the same email twice, a short password, and the Arabic page.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/sign-up/page.tsx](../../src/app/[locale]/(store)/sign-up/page.tsx) | The sign-up page |
| [src/app/[locale]/(store)/account/page.tsx](../../src/app/[locale]/(store)/account/page.tsx) | My account, first version |
| [src/components/store/account/SignUpForm.tsx](../../src/components/store/account/SignUpForm.tsx) | The form |
| [src/components/store/account/AccountLink.tsx](../../src/components/store/account/AccountLink.tsx) | The account icon and menu line; remembers the page to return to |
| [src/components/ui/Field.tsx](../../src/components/ui/Field.tsx) | A labelled text field with hint and error, moved out of the delivery form so both use it |
| [src/components/ui/Toast.tsx](../../src/components/ui/Toast.tsx) | A short message at the bottom of the screen, for any page |
| [src/server/account-actions.ts](../../src/server/account-actions.ts) | Creates the account; signs out |
| [src/server/session.ts](../../src/server/session.ts) | Who is signed in |
| [src/server/account-emails.tsx](../../src/server/account-emails.tsx), [src/emails/welcome.tsx](../../src/emails/welcome.tsx) | The welcome email (`welcome-ar.tsx` is for the preview only) |
| [src/lib/account.ts](../../src/lib/account.ts) | Sign-up rules, and which pages it is safe to return to |
| [src/lib/password.ts](../../src/lib/password.ts) | Password hashing |
| [prisma/migrations/20261229210000_accounts/](../../prisma/migrations/20261229210000_accounts/migration.sql) | The `users` and `sessions` tables; orders and carts linked to users |
| [src/lib/account.test.ts](../../src/lib/account.test.ts), [e2e/j08-sign-up.spec.ts](../../e2e/j08-sign-up.spec.ts) | Tests |

## Also fixed

- **Filters and the Back button (J-02):** pressing Back very soon after ticking a filter left that filter looking ticked. The page now follows the address again.
- **Tests:** the category and search tests now wait for the product list instead of reading it the moment the page opens. On a busy computer, run fewer at once: `npx.cmd playwright test --workers=2`.

## Decisions and known limits

- **The screen wasn't in the design files.** It follows the look of the checkout form.
- **Passwords** are stored only as an Argon2id hash (NFR-004), using Node's built-in version, so there is no new package. It needs Node 24.7 or newer, on your PC and on Vercel.
- **Staying signed in:** 30 days, in a cookie that scripts can't read. The database holds only a hash of its token, so a copy of the database can't be used to sign in.
- **Sign in is J-09.** Until then the Sign in links open the 404 page, and someone who signs out can't sign back in.
- **The cart stays in the browser** for now. Keeping it on the account, and merging it, also comes with sign-in (FR-010).
- **Email addresses aren't verified:** the PRD doesn't ask for it. Orders placed earlier as a guest are therefore not added to an account by email; only the order whose confirmation page was used is.
- **Prisma migrations:** `prisma migrate diff` also suggests dropping `order_number_seq`, because the schema file can't describe that sequence. Always delete those lines from a new migration: without the sequence no order can be placed.
- **Going live** needs this migration (and J-07's) on the online database before `main` is pushed.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (61 unit tests) · `npm.cmd run test:e2e` (68 browser tests, 7 of them new). All pass.
