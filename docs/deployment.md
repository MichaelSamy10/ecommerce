# Deployment (Vercel)

The live site: **https://dailywear.vercel.app**

| | |
|---|---|
| Vercel project | `daily-wear` (team "michaelsamy196-3952's projects", Hobby plan) |
| Server region | Frankfurt (`fra1`), set in [vercel.json](../vercel.json) |
| Database | Prisma Postgres `daily-wear-db`, free plan, Frankfurt |
| Emails | Resend (your key, set as a secret on the project) |
| GitHub | Connected to [MichaelSamy10/ecommerce](https://github.com/MichaelSamy10/ecommerce). **Pushing to `main` deploys the live site**; other branches don't deploy |

## Deploying a change

Vercel builds and publishes the site every time `main` is pushed to GitHub (about a minute). So merging a journey into `main` and pushing it **is** the deploy: only push `main` when the change should go live. The deployment shows its commit in the Vercel dashboard.

Other branches (`journey/*`, `feature/*`) are pushed without deploying. That is set in [vercel.json](../vercel.json) (`git.deploymentEnabled`): preview deployments would use the online database, so a test order on one would land among the real orders.

To deploy from this PC without pushing (for example to redeploy the same code), the CLI still works:

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\node-v26.15.1-win-x64;" + $env:Path
vercel.cmd deploy --prod
```

If the change adds a database migration, apply it to the online database **before** pushing `main` (next section).

## The online database

It is separate from the database on your PC: orders placed on the live site are stored there, and local test orders never reach it.

- Its addresses (`DATABASE_URL` direct, `DATABASE_URL_POOLED` for the site) are set on the Vercel project for Production and Preview only. They are deliberately **not** in `.env.local`, so local work never touches live data.
- To run a migration on it: download the production settings to a temporary file outside the project (`vercel env pull <file> --environment production`), set `DATABASE_URL` from it for one command, run `npx prisma migrate deploy`, then delete the file.
- To browse it: `vercel integration open prisma` opens Prisma Console.
- It was loaded with the sample data from `prisma/seed.ts` (11 products, 27 governorates, 24 sample orders). **Don't run the seed on it again**: it deletes everything first, including real orders.
- To put the catalogue in `prisma/products.ts` online, use `npm run catalogue:add` with `DATABASE_URL` set the same way as for a migration. It deletes nothing: it adds missing products and turns the drawn sample products into drafts.

**Applied online:** everything up to `20261230040000_product_published_at` (J-20), on 30 December 2026. `prisma migrate status` lists what is missing after that. Apply new ones before pushing `main`.

## Settings on the Vercel project

| Name | Where | What |
|---|---|---|
| `DATABASE_URL`, `POSTGRES_URL`, `PRISMA_DATABASE_URL`, `DATABASE_URL_POOLED` | Production, Preview | Set by the Prisma Postgres integration |
| `RESEND_API_KEY` | Production (secret) | Sends the emails |
| `SITE_URL` | Production | `https://dailywear.vercel.app`, used for links and photos in emails and for search engines |
| `DATA_KEY` | Production (secret) | Encrypts refund bank and wallet numbers. Make one with the command in `.env.example` and keep it: without it the saved numbers can't be read |
| `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_CARD_INTEGRATION_ID` | Production (secrets) | **Not set yet.** Card payments (J-07). Without all four, card is shown as not available. Add test keys first, live keys when the store is ready |

List them with `vercel.cmd env ls`. Change one with `vercel.cmd env update <NAME> --environment production`, then redeploy.

## Known limits

- **Emails only reach your own Gmail** until a domain is verified in Resend (see [order-emails.md](order-emails.md)). Orders from other addresses are saved, and the email failure is logged.
- `daily-wear.vercel.app` belongs to someone else, so the address is `dailywear.vercel.app`. A real domain (e.g. `dailywear.com`) can be added later.
- The free database plan has limits on storage and connections, plenty for testing and a small store.
