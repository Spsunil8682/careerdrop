# Deployment

CareerDrop runs on **Vercel** (the Next.js app) with a managed **PostgreSQL** database from Neon or Supabase. Nothing is written to the local disk, so it works on serverless hosting.

## 1. Database

Create a PostgreSQL database.

- **Neon:** copy the **pooled** connection string (the host contains `-pooler`).
- **Supabase:** use the **Transaction pooler** string (port 6543) for the app.

Add `?sslmode=require` if the provider's string does not already include it.

Run migrations from your machine or CI, using a **direct** (non-pooled) URL if the provider gives one, because migrations take locks that poolers handle badly:

```bash
DATABASE_URL="<direct url>" npm run db:deploy
```

`db:deploy` applies the committed migrations only. It never resets data.

## 2. Vercel project

1. Import the GitHub repository into Vercel. The framework is detected as Next.js.
2. Set these environment variables for **Production** (and Preview, if you use it):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The pooled connection string |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `NEXT_PUBLIC_SITE_URL` | Your public origin, for example `https://careerdrop.example`, with no trailing slash |
| `CRON_SECRET` | A long random string. Vercel sends it as `Authorization: Bearer …` to the cron route |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Optional. Post published jobs to a Telegram channel. See [telegram.md](./telegram.md) |

Do **not** set `SEED_DEMO_JOBS` in production. The seed refuses to add demo jobs when `NODE_ENV=production` unless `SEED_ALLOW_PRODUCTION=true`.

3. Deploy. `npm run build` runs `prisma generate` first.

`vercel.json` registers a daily cron (`30 18 * * *`, which is 00:00 IST) that calls `/api/cron/expire-jobs`. It marks published jobs past their expiry date as expired. Check that it appears under **Settings → Cron Jobs**.

## 3. First admin

Create the admin account once, from your machine, against the production database:

```bash
DATABASE_URL="<direct url>" ADMIN_EMAIL=you@example.com npm run admin:create
```

You will be prompted for a password (at least 12 characters, hidden). Then sign in at `/admin/login`. See [admin-setup.md](./admin-setup.md).

Reference data (the 19 categories, the job sources and the settings row) is created by the seed. Run it once against the production database with `SEED_DEMO_JOBS=false`:

```bash
DATABASE_URL="<direct url>" SEED_DEMO_JOBS=false npm run db:seed
```

It is idempotent. Leave `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` unset there, because you created the admin above. If you skip the seed, add categories and sources under **Admin → Categories / Sources**.

## 4. After deploy

- Open `/sitemap.xml` and `/robots.txt` and check the domain.
- Submit the sitemap in Google Search Console.
- In **Admin → Community**, add your WhatsApp and Telegram channel links. Until you do, the join buttons are hidden.
- Create an API key under **Admin → API keys** if you will use the publishing API ([api.md](./api.md)).
- Test a job's structured data with Google's Rich Results Test.

## 5. Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request against a Postgres 17 service: lint, typecheck, unit and integration tests, migrate and seed, an OpenAPI freshness check (`npm run openapi` must leave `docs/openapi.json` unchanged), a production build, and the Playwright end-to-end suite. CI needs no secrets.

Deploys come from Vercel's GitHub integration. Enable branch protection on `main` so the CI check must pass before merging.

## 6. Schema changes

1. Change `prisma/schema.prisma`.
2. `npm run db:migrate -- --name <what-changed>` locally. Commit the generated migration.
3. Merge. Run `npm run db:deploy` against production before or as part of the deploy.

Prefer additive changes (new nullable columns, new tables) so the old and new code both work during a rollout.

## Known limits

- **Soft 404 status.** With Cache Components, an unknown `/jobs/<slug>` returns HTTP 200 with the not-found page and `noindex`, because the status code is sent before the data lookup finishes. Search engines treat the `noindex` correctly, and expired jobs are handled explicitly.
- **CSP.** Scripts allow `'unsafe-inline'` because Next.js inlines bootstrap scripts. Moving to nonces would make every page dynamic.
- **Rate limiting** is a Postgres fixed window. It is accurate and needs no extra service, but adds a small write per limited request. Move it to Redis if traffic grows a lot.

## CareerDrop Publisher on Vercel

The App Router serves stateless Streamable HTTP at `https://www.careerdrop.in/api/v1/mcp`.
Use the production site URL for `NEXT_PUBLIC_SITE_URL`. No Netlify function or rewrite is required.
Connect with a Bearer API key scoped to `jobs:read` and `jobs:write` in the connector's secure credential field.
After deployment, an unauthenticated JSON POST should return 401. A browser GET returns 405 because there is no standalone event stream.

Verify authenticated `initialize`, send `notifications/initialized`, then check that `tools/list` exposes only
`getMeta`, `checkDuplicate`, and `createDraft`. Read the metadata and check for duplicates before asking for approval.
Draft creation requires `confirmed: true` and an `idempotencyKey`. Supply `confirmedPossibleMatchIds` only for
reviewed, distinct jobs. For retries keep the arguments and key identical. Use a new key for changed arguments.
Existing REST publication and interview endpoints are separate from this adapter.
