# Architecture

CareerDrop is a **modular monolith**: one Next.js app, one PostgreSQL database, with strict layers so each concern can be changed or tested on its own.

```
 browser ──► src/app (pages, route handlers, server actions)   thin: parse input, call a service, render
                 │
                 ├──► src/features/*, src/components     UI (React). No database access, no business rules.
                 │
                 ▼
             src/services          business rules: publish checks, duplicate detection, lifecycle, audit
                 │
                 ▼
             src/repositories      the only code that talks to Prisma
                 │
                 ▼
             PostgreSQL            (Prisma schema + migrations in /prisma)

 src/validators  Zod schemas shared by the admin form, the API and the OpenAPI spec
 src/lib         pure helpers (URLs, salary, text, slugs, DTOs, SEO builders, rate limiting)
 src/config      constants: options, nav, site settings
```

## Rules the layers enforce

| Rule | Where |
| --- | --- |
| Route handlers and pages never import Prisma | repositories only |
| Every write goes through a service, so audit logging and cache invalidation can't be skipped | `services/*.service.ts` |
| Public pages only see **DTOs** that have private data stripped | `lib/job-dto.ts` |
| Unverified recruiter contacts never reach a public page or the cache | `isMethodPublic` in `lib/job-rules.ts`, applied in the DTO |
| Admin pages and actions authorise on the server | `requireAdmin()` / `assertAdmin()` in `lib/admin-guard.ts` |

## Public pages and caching (Next.js Cache Components)

Public reads are `'use cache'` functions in `services/public-jobs.ts`, tagged `jobs`, `job:<slug>`, `catalog` or `settings`. Pages render a **static shell** at build time and stream the data. When an admin or the API changes something, the service calls `invalidate(...tags)`, so the next visitor sees fresh content immediately; otherwise entries refresh every few minutes.

Things that follow from this:

* Anything that reads the clock or random values must be inside a cached function or behind `connection()`. Job pages carry `asOf` and `closed` in the DTO (computed when the cache entry is built) instead of calling `new Date()` while rendering. Relative dates ("2 days ago") are computed in a client component.
* Dynamic routes (`/jobs/[slug]`, category and location pages) are wrapped in `<Suspense>`. Unknown slugs therefore stream the 404 page with **HTTP 200** and a `noindex` tag, which is how Next.js behaves once a shell has been sent. Search engines drop such pages. Removed jobs that were once live are handled separately (see Expired jobs).
* The two special categories (`internships`, `fresher-jobs`) are redirected with a real `308` from `next.config.ts`.

## Data model

Defined in `prisma/schema.prisma`. Highlights:

* **Job** keeps derived columns so filtering stays fast and consistent: `citySlug`, `fingerprint` (company + title + city/work mode), `sourceUrlKey` (normalised source URL, unique), annual-INR salary bounds, and a `searchText` column with a `pg_trgm` index.
* **JobApplicationMethod** holds external links, emails and phone numbers, with `publicContactVerified` and `whatsappAuthorized` flags.
* Analytics rows (**JobView**, **ApplicationClick**, **CommunityClick**) contain ids, a type and a timestamp. No IP addresses, user agents or cookies.
* **AuditLog** records who did what: admin, API key or system, with the API request id.
* **IdempotencyRecord** and **RateLimitBucket** back the API.
* Unknown information is stored as `NULL`. Nothing is guessed, and the UI hides blank fields.

## Publishing rules

A job can be published only if it has a title, a company, a description of at least 80 characters, a category, at least one **public** way to apply, and no passed deadline (`getPublishIssues`). The admin form, the API and bulk import all share this check, so there is one definition of "ready".

### Duplicate detection

* **Exact** (blocked, `409 DUPLICATE_JOB`): same normalised source URL (LinkedIn and Indeed links are reduced to the job id, tracking parameters removed), or same company + title + city/work-mode fingerprint.
* **Possible** (`409 POSSIBLE_DUPLICATE` until `confirmNotDuplicate`): same company and location with a very similar title (token overlap at least 0.8).

### Expired jobs

A job becomes `EXPIRED` when an admin or API caller expires it, when a report is resolved with "expire", or when the daily cron (`/api/cron/expire-jobs`) finds a passed deadline. Expired jobs stay reachable at their URL with a clear banner, are marked `noindex`, lose their JobPosting structured data, and disappear from listings and the sitemap.

## Security notes

* **Admin auth**: Auth.js credentials, bcrypt (cost 12), JWT cookie (8 h), lockout after 5 failures, per-visitor sign-in rate limit. `proxy.ts` only redirects visitors without a cookie; real authorisation is re-checked against the database on every admin page and server action.
* **API keys**: `cd_live_` + 256 random bits, shown once, stored as a SHA-256 hash, scoped (`jobs:read|write|publish|expire`), rate limited per key, optional expiry, revocable.
* **Rate limiting** is a fixed window in PostgreSQL keyed by a *daily-salted hash* of the visitor IP, which works across serverless instances without storing IPs. Swap in Redis if you outgrow it.
* **URLs**: every external link is validated (https only, public host, no credentials) when saved and again before redirecting.
* **XSS**: React escapes output; JSON-LD escapes `<`; JobPosting descriptions are HTML-escaped.
* **Headers**: CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS, referrer and permissions policies. The script policy keeps `'unsafe-inline'` because a per-request nonce would make every page dynamic and defeat caching; the rest of the policy still applies.
* **Company logos** use a plain `<img>` (with a fallback) rather than `next/image`, because logos come from arbitrary hosts and `next/image` would need an open `remotePatterns` allow-list.
* **Recruiter contacts** are public only when an admin ticks "shared publicly for applications". WhatsApp buttons additionally need "WhatsApp allowed".

## Community-exclusive listings (future)

Nothing gates content today. To add it later, add `visibility` to `Job` (`PUBLIC` | `COMMUNITY`), set it in `toPublicJobDetail` to hide the application methods behind a join step, and add the field to the validators. The DTO layer is the single choke point where public data is decided, so no page needs to change.

## Where things live

| Need | File |
| --- | --- |
| Add a filter | `validators/filters.ts`, `repositories/job.repository.ts` (`buildPublicWhere`), `features/jobs/components/job-filters.tsx` |
| Change publish rules | `lib/job-rules.ts` |
| Change what visitors see of a job | `lib/job-dto.ts` |
| Add an API endpoint | `app/api/v1/…` using `handleApi`, then `lib/openapi.ts` |
| Add an admin page | `app/admin/(panel)/…`, calling `requireAdmin()` |
