# J-10 · Reset a password

Branch `journey/j10-reset-password` · PRD: J-10, S-15, S-16, S-25, FR-019, FR-025

## What's new

- **Forgot password?** on the sign-in page opens `/en/forgot-password` (`/ar/...`). The answer is always "If this email has an account, we've sent a link".
- **Reset email** in the language of the page, with a button to choose a new password.
- **Choose a new password** (`/en/reset-password?token=...`): typed twice, 8 characters or more. Afterwards the shopper is signed in, on My account, and signed out everywhere else.
- **Old or used links** (they work once, for 1 hour) show "This link has expired" with a button to send a new one.

## Try it

1. Sign in page → Forgot password? → your email. The email only arrives at the Gmail your Resend account uses, until a domain is verified.
2. Open the link, choose a password, then open the same link again.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/forgot-password/page.tsx](../../src/app/[locale]/(store)/forgot-password/page.tsx), [ForgotPasswordForm.tsx](../../src/components/store/account/ForgotPasswordForm.tsx) | Asking for a link |
| [src/app/[locale]/(store)/reset-password/page.tsx](../../src/app/[locale]/(store)/reset-password/page.tsx), [ResetPasswordForm.tsx](../../src/components/store/account/ResetPasswordForm.tsx) | Choosing the new password |
| [src/emails/password-reset.tsx](../../src/emails/password-reset.tsx), [src/emails/_parts/Notice.tsx](../../src/emails/_parts/Notice.tsx) | The email, and the short-email layout it shares with the welcome email |
| [src/components/ui/useFields.ts](../../src/components/ui/useFields.ts), [SubmitButton.tsx](../../src/components/ui/SubmitButton.tsx), [AccountFrame.tsx](../../src/components/store/account/AccountFrame.tsx) | Shared form pieces |
| [prisma/migrations/20261230000000_password_resets/](../../prisma/migrations/20261230000000_password_resets/migration.sql) | The `password_resets` table |
| [e2e/j10-reset-password.spec.ts](../../e2e/j10-reset-password.spec.ts), [e2e/helpers.ts](../../e2e/helpers.ts) | Tests, and helpers for later journeys |

## Decisions and known limits

- **At most 5 links per email in 15 minutes,** so nobody can flood an inbox. The page doesn't mention it.
- **Only a hash of the link's secret is stored,** so a copy of the database can't be used to change a password.
- **Resetting also lifts a sign-in pause** (J-09) for that email.
- **Going live** needs this migration on the online database first.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 67 unit tests and 81 browser tests.
