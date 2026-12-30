@AGENTS.md

# Daily Wear

Bilingual web store for one Egyptian clothing shop (English default, Arabic RTL), cash on delivery now, card later. Next.js 16 (App Router, Cache Components) · next-intl · Tailwind v4 · PostgreSQL + Prisma 7 · React Email + Resend · Vitest · Playwright. Live at https://dailywear.vercel.app.

## Sources of truth

- `docs/PRD.md`: the product spec: journeys (J-xx), screens (S-xx), requirements (FR-xxx, NFR-xxx), data model. Read the journey's section before building it.
- `docs/design-brief.md`: the original handoff brief: design tokens, which mockup is which screen, sample images, behaviour shown in the designs, what's not in v1.
- `handoff/design/*.dc.html`: the design mockups. Local reference only, git-ignored, never commit them.
- Where this file and the PRD or brief disagree, this file wins (decisions made since the handoff).
- Read the relevant `docs/` file when a task touches its topic:
  - `docs/journeys/jNN-*.md`: what each journey added (pages, components, decisions)
  - `docs/order-emails.md`: emails, React Email templates, Resend
  - `docs/deployment.md`: Vercel, online database, env vars
  - `docs/features.md`: every feature at a glance (add new ones there)
  - `docs/database.md`: every table and what it holds (update when the schema changes)
  - `docs/product-form.md`: every input of the Add product form and what it does

## Decisions since the handoff

- **English is the default language** (overrides PRD A8 and the brief). URLs `/en/...` and `/ar/...`.
- **J-16 (delete an account) is not built**: the user dropped it, with FR-021 and its dialog on S-17.
- **J-21 to J-23 were added back** (user, 30 Dec 2026): J-21 (returns in the admin panel), then J-22 (settings) and J-23 (customers), one at a time.
- Hover effects ease in (short transition), never a sharp change.
- "Daily Wear" is never translated. Every UI string lives in `messages/en.json` and `messages/ar.json`.
- Logical CSS only (`ms-`, `pe-`, `start-`, `text-start`); `npm run lint` enforces it. Numbers, phones and emails stay LTR inside Arabic text.
- Money is stored in piastres (whole numbers); prices use Western digits.

## How we work

- Build one PRD journey at a time, then **stop and ask the user to review**. Never build several journeys in one go.
- Each journey gets its own branch `journey/jNN-<name>`, merged into `main` with `--no-ff` only after the user approves. Keep branches after merging.
- **Only journeys get branches** (user, 30 Dec 2026). A fix or small feature goes on the open journey branch if one is being built, otherwise straight on `main`. No new branch per fix.
- After each journey, give the user a short "what's new and which components were added" summary and save it as `docs/journeys/jNN-<name>.md`.
- Before asking for review, run: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` (one Playwright spec per journey in `e2e/`).
- No attribution or Co-Authored-By lines in commits or PRs.

## Deployment and secrets

- **Pushing `main` to GitHub deploys the live site** (Vercel is connected to the repo; other branches don't deploy). Push `main` only when the user asks for the change to go live.
- **Never run the seed on the online database**: it wipes real orders. Migrations only (see `docs/deployment.md`).
- Don't run `vercel link` again: it rewrites `.env.local` and drops the Resend key.
- Never commit `.env` / `.env.local`, and never print secret values.

## This machine (Windows)

- Node and Postgres are portable installs, not on the tool shells' PATH. Prefix PowerShell commands with
  `$env:Path = "$env:LOCALAPPDATA\Programs\node-v26.15.1-win-x64;$env:LOCALAPPDATA\Programs\pg17\pgsql\bin;" + $env:Path`
- PowerShell's execution policy is AllSigned: use `npm.cmd`, `npx.cmd`, `vercel.cmd`.
- Start the database after a reboot with `npm run db:start`. Local DB user, password and name: `dailywear`.
- The user's dev server runs on port 3001 (3000 is another project). E2E uses 3100, email preview 3002.
- `prisma migrate dev` fails non-interactively: use `prisma migrate diff` + `prisma migrate deploy`.
