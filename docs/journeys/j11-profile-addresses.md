# J-11 · Manage profile and addresses

Branch `journey/j11-profile-addresses` · PRD: J-11, S-17, S-18, S-08, FR-020

## What's new

- **My account** has a menu: Profile, Addresses and Sign out (a row above the page on phones).
- **Profile** (`/en/account`): change the name, mobile and marketing emails. The email is shown but can't be changed.
- **Change password:** asks for the current one, and signs out the customer's other browsers.
- **Addresses** (`/en/account/addresses`): add, edit, delete after confirming, and choose the default. The form has the same fields and rules as checkout.
- **Checkout** starts with the default address filled in, along with the account's email. Another saved address, or a new one, is one tap away.

## Try it

Sign in, open My account → Addresses, add two addresses, then check out: the default one is already chosen.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/account/layout.tsx](../../src/app/[locale]/(store)/account/layout.tsx), [AccountMenu.tsx](../../src/components/store/account/AccountMenu.tsx) | The account pages' frame and menu |
| [ProfileForm.tsx](../../src/components/store/account/ProfileForm.tsx), [PasswordForm.tsx](../../src/components/store/account/PasswordForm.tsx) | The two forms on Profile |
| [src/app/[locale]/(store)/account/addresses/page.tsx](../../src/app/[locale]/(store)/account/addresses/page.tsx), [AddressBook.tsx](../../src/components/store/account/AddressBook.tsx), [AddressForm.tsx](../../src/components/store/account/AddressForm.tsx) | Saved addresses |
| [src/server/profile-actions.ts](../../src/server/profile-actions.ts), [src/server/addresses.ts](../../src/server/addresses.ts), [src/server/account-page.ts](../../src/server/account-page.ts) | Saving, reading, and sending guests to Sign in |
| [src/components/ui/Dialog.tsx](../../src/components/ui/Dialog.tsx), [Select.tsx](../../src/components/ui/Select.tsx) | A modal window and a dropdown, for any page |
| [prisma/migrations/20261230010000_addresses/](../../prisma/migrations/20261230010000_addresses/migration.sql) | The `addresses` table |
| [e2e/j11-profile-addresses.spec.ts](../../e2e/j11-profile-addresses.spec.ts) | Tests |

## Decisions and known limits

- **There is always exactly one default** once an address exists: the first one added, or the oldest left when the default is deleted.
- **Details typed at checkout win** over the default address until the order is placed. They are not saved as an address.
- **An address in a governorate without delivery** can't be saved. If delivery is turned off later, checkout says so at once.
- **At most 20 addresses** per account.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 68 unit tests and 86 browser tests.
