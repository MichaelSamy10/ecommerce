# J-17 · Admin sign-in and dashboard

Branch `journey/j17-admin-sign-in` · PRD: J-17, S-26, S-27, FR-027, FR-034

> **Added since** (branch `feature/admin-link`): a signed-in admin sees an **Admin panel** button in the store header, beside the account icon (a line in the phone menu). Guests and customers never see it. Code: [AdminPanelLink.tsx](../../src/components/store/account/AdminPanelLink.tsx).

## What's new

- **The admin panel** at `/en/admin` and `/ar/admin`, with its own menu and no store header.
- **Admin sign in** (`/en/admin/sign-in`): only for admin accounts. A customer's account gets "Email or password is incorrect", like a wrong password. The same 5-tries pause applies.
- **Signed out after 8 hours** without opening anything.
- **Forgot password** is the store's own flow. An admin lands in the panel afterwards.
- **Dashboard:** orders to confirm and to ship, returns to review, low-stock items, sales today and this month, and the latest 10 orders. Each number loads by itself; one that fails shows Retry.

## Try it

There is no admin account yet. Make yours once:

```powershell
npm.cmd run admin:add -- you@example.com "Your name"
```

It makes the account, or turns your existing store account into an admin. No password is shown or asked for. A new account then uses **Forgot password?** on the sign-in page; an existing one keeps its password.

## New files

| File | What it is |
|---|---|
| `src/app/[locale]/admin/` | The panel: `sign-in`, and `(panel)` with the menu and every page |
| `src/app/[locale]/(store)/` | The store's pages moved here, so the header and footer are only theirs. Addresses are unchanged |
| [src/server/admin/](../../src/server/admin/) | Who is an admin, and the dashboard's numbers |
| [src/components/admin/](../../src/components/admin/) | Menu, tiles, tables, sign-in form |
| [scripts/make-admin.ts](../../scripts/make-admin.ts) | `npm run admin:add` |
| [e2e/j17-admin-sign-in.spec.ts](../../e2e/j17-admin-sign-in.spec.ts) | Tests |

## Database

`20261230030000_admin_sessions`: when each session was last used.

## Decisions and known limits

- **Every page and every action checks for an admin** in the database, not only the menu or the address.
- **One sign-in for both:** an admin is also signed in to the store, and can shop with the same account.
- **Sales** count orders by the day they were placed, delivery included, without cancelled ones. Returns are not taken off.
- **Low stock** counts published products only, with 5 or fewer left to sell.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 79 unit tests and 106 browser tests.
