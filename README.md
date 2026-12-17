# CareerDrop

**Fresh Jobs. Better Careers.** CareerDrop collects IT job openings from many platforms in one place. Visitors browse and apply on the original source or through the recruiter's public contact details. They never register or upload a résumé. CareerDrop is an aggregator, not the hiring company.

Stack: Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, PostgreSQL, Prisma 7, Auth.js (admin only), Zod, React Hook Form, Recharts, Vitest and Playwright.

## Quick start

Requirements: Node.js 20.19 or newer, and PostgreSQL 15 or newer (Docker Compose, or the bundled embedded server).

```bash
npm install
cp .env.example .env
```

Edit `.env`:

- `AUTH_SECRET`: run `openssl rand -base64 32`.
- `SEED_ADMIN_PASSWORD`: at least 12 characters.

Start a database, using either option:

```bash
docker compose up -d db      # with Docker
npm run db:embedded          # without Docker; keep this terminal open
```

Then, in another terminal:

```bash
npm run db:deploy            # apply migrations
npm run db:seed              # categories, sources, your admin, demo jobs
npm run dev                  # http://localhost:3000
```

Sign in at <http://localhost:3000/admin/login> with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.

Demo jobs are fictional, labelled **Demo** on the site, hidden from search engines and left out of the sitemap. Delete them before launch.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop, build, serve |
| `npm run lint` / `typecheck` | ESLint, TypeScript |
| `npm test` | Unit and integration tests (needs `TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright (builds and starts the app itself) |
| `npm run db:migrate` | Create a migration during development |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:seed` | Reference data, optional admin and demo jobs |
| `npm run admin:create` | Create an admin or reset a password |
| `npm run openapi` | Regenerate `docs/openapi.json` |

Integration tests truncate tables. `TEST_DATABASE_URL` must point to a disposable database, never your real one.

## What's included

- **Public site:** home, search and filters (category, experience, location, skills, salary, work mode, employment type, date, source) driven by the URL, with server-side pagination, category and location landing pages, remote, fresher and internship pages, job details with a sticky apply panel, a report button, and related jobs.
- **Applying:** external link (tracked), email (copy, `mailto:` with a generated subject) and phone (copy, WhatsApp only if the recruiter allowed it). Private contacts are never sent to the browser.
- **Community:** WhatsApp and Telegram calls to action on every public page, set in the admin and click-tracked. Unset channels are hidden.
- **Admin (`/admin`):** analytics with date ranges, job create, edit, bulk import, publish, draft, feature, expire, archive and delete, previews, companies, categories, sources, community links, reports, API keys, activity history, and copy-ready social posts.
- **Publishing API (`/api/v1`):** API-key auth with scopes, validation, rate limits, idempotency, duplicate detection, audit log, OpenAPI 3.1 for GPT Actions. See [docs/api.md](docs/api.md).
- **SEO:** metadata, canonical URLs, Open Graph and Twitter cards, breadcrumb and JobPosting JSON-LD that matches the visible page, sitemap, robots, and `noindex` for expired and demo jobs.

## Project layout

```
src/app            Routes, layouts, route handlers (thin)
src/features       Feature UI: jobs, admin, community
src/components     Shared UI (shadcn/ui, layout, seo)
src/services       Business rules
src/repositories   The only code that talks to Prisma
src/validators     Zod schemas
src/lib            Helpers: auth guard, DTOs, SEO, OpenAPI, rate limiting
src/config         Site, options, constants
prisma             Schema, migrations, seed
tests              unit, integration, e2e
docs               Architecture, API, deployment, admin guide
```

Dependencies point one way: validators → services → repositories → database. Route handlers and server actions validate input, call a service and return. See [docs/architecture.md](docs/architecture.md).

## Security notes

- Admin pages and server actions check the session on the server. The proxy only redirects early.
- Passwords use bcrypt. Sign-in locks after 5 failures. Sessions last 8 hours.
- API keys are stored as SHA-256 hashes and shown once.
- Analytics rows hold no personal data. Rate limiting uses a daily-salted IP hash.
- External URLs must be `http(s)`. Job text is rendered as escaped text, not HTML.
- Security headers and a CSP are set in `next.config.ts`. The CSP allows inline scripts, as Next.js needs.

## Documentation

- [Architecture](docs/architecture.md)
- [API reference](docs/api.md) and [OpenAPI spec](docs/openapi.json)
- [Telegram channel auto-posting](docs/telegram.md)
- [MCP endpoint and OAuth](docs/mcp.md) (connect ChatGPT; Netlify only)
- [Deployment](docs/deployment.md)
- [Admin guide](docs/admin-setup.md)

## Next.js version note

This project uses a Next.js release with changed APIs (`proxy.ts` instead of middleware, Cache Components, async `params`). Read `node_modules/next/dist/docs/` before changing routing or caching.
