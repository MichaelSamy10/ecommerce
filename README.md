# Daily Wear

Bilingual (English default, Arabic RTL) web store. The product spec is [docs/PRD.md](docs/PRD.md) and the original design brief is [docs/design-brief.md](docs/design-brief.md). The design mockups (`handoff/design/*.dc.html`) are a local reference only and are not in git; the site itself is the Next.js app in `src/`.

What each journey added (pages, components, decisions): [docs/journeys/](docs/journeys/). Live site and how to deploy: [docs/deployment.md](docs/deployment.md).

Stack: Next.js 16 (App Router, Cache Components) · next-intl · Tailwind CSS v4 · PostgreSQL + Prisma 7 · Zod · React Email · Vitest · Playwright.

## Run it locally

```powershell
npm run db:start     # start the local PostgreSQL cluster (first time per boot)
npm run dev          # http://localhost:3000 → redirects to /en
npm run email:dev    # http://localhost:3002 → preview of the emails (product photos load from the dev server)
```

First-time setup on a new machine: copy `.env.example` to `.env`, then `npm install`, `npm run db:migrate`, `npm run db:seed`.

## Checks

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint, plus `lint:rtl`, which rejects physical left/right styling (use `ms-`/`pe-`/`start-`/`text-start`) |
| `npm run typecheck` | Route types plus `tsc` |
| `npm test` | Unit tests (money formatting, emails etc.) |
| `npm run test:e2e` | Production build plus one Playwright smoke test per journey (`e2e/`) |

## Where things live

- `messages/ar.json`, `messages/en.json`: every UI string. "Daily Wear" is never translated.
- `src/app/[locale]/`: pages. `/ar/...` and `/en/...`. Unknown paths go to the localized 404 page.
- `src/components/ui`, `src/components/store`: shared and store components.
- `src/server/`: database access (`catalog.ts`, `settings.ts`) with `use cache`.
- `src/emails/`: the emails, as React Email templates (see [docs/order-emails.md](docs/order-emails.md)).
- `src/lib/`: money (piastres, Western digits), routes, SEO helpers.
- `prisma/schema.prisma`, `prisma/seed.ts`, `prisma/products.ts`: data model, sample data and the product catalogue. Product photos are from [Pexels](https://www.pexels.com/license/) (free for commercial use), stored as `public/images/products/<Pexels id>.jpg`.

Money is stored in piastres (1 EGP = 100). Prices always use Western digits: `1,250 EGP` / `1,250 ج.م`.
