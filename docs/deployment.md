# Deployment (Vercel)

The live site: **https://dailywear.vercel.app**

| | |
|---|---|
| Vercel project | `daily-wear` (team "michaelsamy196-3952's projects", Hobby plan) |
| Server region | Frankfurt (`fra1`), set in [vercel.json](../vercel.json) |
| Database | Prisma Postgres `daily-wear-db`, free plan, Frankfurt |
| Emails | Resend (your key, set as a secret on the project) |
| GitHub | **Not connected.** Pushing does not deploy; the site only changes when we deploy on purpose |

## Deploying a change

The site is deployed from this folder on your PC, with whatever code is checked out:

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\node-v26.15.1-win-x64;" + $env:Path
vercel.cmd deploy --prod
```

The build runs on Vercel (about a minute). If the change adds a database migration, apply it to the online database **before** deploying (next section).

## The online database

It is separate from the database on your PC: orders placed on the live site are stored there, and local test orders never reach it.

- Its addresses (`DATABASE_URL` direct, `DATABASE_URL_POOLED` for the site) are set on the Vercel project for Production and Preview only. They are deliberately **not** in `.env.local`, so local work never touches live data.
- To run a migration on it: download the production settings to a temporary file outside the project (`vercel env pull <file> --environment production`), set `DATABASE_URL` from it for one command, run `npx prisma migrate deploy`, then delete the file.
- To browse it: `vercel integration open prisma` opens Prisma Console.
- It was loaded with the sample data from `prisma/seed.ts` (11 products, 27 governorates, 24 sample orders). **Don't run the seed on it again**: it deletes everything first, including real orders.

## Settings on the Vercel project

| Name | Where | What |
|---|---|---|
| `DATABASE_URL`, `POSTGRES_URL`, `PRISMA_DATABASE_URL`, `DATABASE_URL_POOLED` | Production, Preview | Set by the Prisma Postgres integration |
| `RESEND_API_KEY` | Production (secret) | Sends the emails |
| `SITE_URL` | Production | `https://dailywear.vercel.app`, used for links and photos in emails and for search engines |

List them with `vercel.cmd env ls`. Change one with `vercel.cmd env update <NAME> --environment production`, then redeploy.

## Known limits

- **Emails only reach your own Gmail** until a domain is verified in Resend (see [order-emails.md](order-emails.md)). Orders from other addresses are saved, and the email failure is logged.
- `daily-wear.vercel.app` belongs to someone else, so the address is `dailywear.vercel.app`. A real domain (e.g. `dailywear.com`) can be added later.
- The free database plan has limits on storage and connections, plenty for testing and a small store.
