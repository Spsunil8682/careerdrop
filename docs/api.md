# CareerDrop publishing API (v1)

A JSON API for publishing and managing jobs from automation, such as a Custom GPT. The machine-readable spec is [`openapi.json`](./openapi.json) (OpenAPI 3.1). The running app also serves it at `/api/v1/openapi.json`.

Regenerate the file after changing `src/lib/openapi.ts` or the validators with `npm run openapi`. CI fails if it is stale.

## Authentication

Create a key in **Admin → API keys**. The full key is shown once. Only its SHA-256 hash is stored.

```
Authorization: Bearer cd_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Keep keys server-side. Never put one in browser code or a public repository. Revoke a leaked key in the admin and create a new one.

### Scopes

| Scope | Allows |
| --- | --- |
| `jobs:read` | `GET /jobs`, `GET /jobs/{id}`, `GET /meta`, `POST /jobs/check-duplicate` |
| `jobs:write` | `POST /jobs` (as draft), `POST /jobs/bulk`, `PATCH /jobs/{id}` |
| `jobs:publish` | `POST /jobs/{id}/publish`, and `action: "publish"` on create |
| `jobs:expire` | `POST /jobs/{id}/expire` |

A request outside the key's scopes returns `403 FORBIDDEN`.

## Endpoints

| Method and path | Purpose |
| --- | --- |
| `GET /api/v1/meta` | Valid category slugs, source slugs and enum values |
| `GET /api/v1/jobs` | List jobs (filter by `status`, `q`, `page`, `pageSize`) |
| `POST /api/v1/jobs` | Create a job as a draft, or publish it with `action: "publish"` |
| `POST /api/v1/jobs/bulk` | Create up to 25 jobs; each item succeeds or fails on its own |
| `POST /api/v1/jobs/check-duplicate` | Check a job for duplicates without saving |
| `GET /api/v1/jobs/{id}` | Fetch one job |
| `PATCH /api/v1/jobs/{id}` | Update fields |
| `POST /api/v1/jobs/{id}/publish` | Publish a draft |
| `POST /api/v1/jobs/{id}/expire` | Mark a job expired |

Call `GET /api/v1/meta` first to get the exact category and source slugs.

## Behaviour

- **Unknown is null.** Omit anything the source does not state. The API never fills in missing values.
- **Public contacts.** An email or phone number is shown on the site only when `publicContactVerified` is `true`, meaning the poster shared it publicly. External links are always public.
- **Publish gate.** Publishing needs a title, company, category, a description of at least 80 characters and at least one public application method. Otherwise you get `422 NOT_PUBLISHABLE` with the missing items in `details`.
- **`publicUrl`** is `null` unless the job is `PUBLISHED`. It is never guessed.
- **Duplicates.**
  - *Exact* (same normalised source URL, or same company, title and location): `409 DUPLICATE_JOB`. The response lists the existing job.
  - *Possible* (same company and location with a very similar title): `409 POSSIBLE_DUPLICATE`. Send `"confirmNotDuplicate": true` to create it anyway.
- **Idempotency.** Send `Idempotency-Key: <8–128 chars>` on POST requests. A retry with the same key and body replays the first response. The same key with a different body returns `422`. A retry while the first request is still running returns `409`. Server errors (5xx) are not stored, so you can retry them.
- **Rate limits.** Per key, with `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers. A request over the limit returns `429` with `Retry-After`. An unauthenticated per-IP limit also applies.
- **Audit log.** Every write is recorded under the key's name in **Admin → Activity**.
- **Request size.** Bodies over 1 MB are rejected.
- Every response carries `X-Request-Id` and `Cache-Control: no-store`.

## Errors

All errors share one shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request body is invalid. See details.fields for each problem.",
    "details": { "fields": { "title": "Enter the job title" } },
    "requestId": "134de43d-7127-4c70-975d-9930550c8826"
  }
}
```

| Status | Codes |
| --- | --- |
| 400 | `BAD_REQUEST` (malformed JSON, bad idempotency key) |
| 401 | `UNAUTHORIZED` |
| 403 | `FORBIDDEN` (the key lacks the needed scope) |
| 404 | `NOT_FOUND` |
| 409 | `DUPLICATE_JOB`, `POSSIBLE_DUPLICATE`, `INVALID_STATE` (for example, publishing an expired job), `IDEMPOTENCY_IN_PROGRESS` |
| 413 | `PAYLOAD_TOO_LARGE` |
| 422 | `VALIDATION_ERROR`, `NOT_PUBLISHABLE`, `UNKNOWN_REFERENCE` (unknown category or source slug), `IDEMPOTENCY_KEY_REUSED` |
| 429 | `RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` |

Include the `requestId` when reporting a problem.

## Examples

### Create a draft

```bash
curl -X POST https://your-domain.com/api/v1/jobs \
  -H "Authorization: Bearer $CAREERDROP_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 2026-12-15-northwind-senior-react" \
  -d '{
    "title": "Senior React Developer",
    "company": { "name": "Northwind Labs", "websiteUrl": "https://northwind.example" },
    "categorySlug": "react-js-and-next-js",
    "sourceSlug": "linkedin",
    "sourceUrl": "https://www.linkedin.com/jobs/view/3999999999",
    "description": "Lead the front end of our analytics product. You will design components, review code and work closely with design and backend engineers on a fast moving team.",
    "responsibilities": ["Build and ship UI features", "Review pull requests"],
    "qualifications": ["4+ years with React", "Strong TypeScript"],
    "skills": ["React", "TypeScript", "Next.js"],
    "experienceMin": 4,
    "experienceMax": 7,
    "salaryMin": 2500000,
    "salaryMax": 3500000,
    "salaryCurrency": "INR",
    "salaryPeriod": "YEAR",
    "location": "Bengaluru, India (Hybrid)",
    "city": "Bengaluru",
    "country": "IN",
    "workMode": "HYBRID",
    "employmentType": "FULL_TIME",
    "applicationMethods": [
      { "type": "EXTERNAL_LINK", "url": "https://northwind.example/careers/senior-react" }
    ],
    "action": "draft"
  }'
```

Response `201` (abridged):

```json
{
  "data": {
    "id": "cmxp1dxm3001njxhki18x8dye",
    "slug": "senior-react-developer-northwind-labs",
    "status": "DRAFT",
    "publicUrl": null,
    "title": "Senior React Developer",
    "company": { "name": "Northwind Labs", "websiteUrl": "https://northwind.example", "logoUrl": null },
    "categorySlug": "react-js-and-next-js",
    "sourceSlug": "linkedin",
    "workMode": "HYBRID",
    "employmentType": "FULL_TIME",
    "isFeatured": false,
    "isDemo": false,
    "publishedAt": null,
    "applicationMethods": [
      {
        "type": "EXTERNAL_LINK",
        "url": "https://northwind.example/careers/senior-react",
        "email": null,
        "phone": null,
        "whatsappAuthorized": false,
        "publicContactVerified": true,
        "visibleToPublic": true
      }
    ]
  }
}
```

### Publish

```bash
curl -X POST https://your-domain.com/api/v1/jobs/cmxp1dxm3001njxhki18x8dye/publish \
  -H "Authorization: Bearer $CAREERDROP_KEY"
```

The response has `status: "PUBLISHED"` and the real `publicUrl`, for example `https://your-domain.com/jobs/senior-react-developer-northwind-labs`.

### Duplicate

Sending the same job again returns `409`:

```json
{
  "error": {
    "code": "DUPLICATE_JOB",
    "message": "This job already exists.",
    "details": {
      "matches": [
        {
          "id": "cmxp1dxm3001njxhki18x8dye",
          "slug": "senior-react-developer-northwind-labs",
          "title": "Senior React Developer",
          "company": "Northwind Labs",
          "status": "DRAFT",
          "level": "exact",
          "reasons": ["SAME_COMPANY_TITLE_LOCATION"]
        }
      ],
      "existingJobId": "cmxp1dxm3001njxhki18x8dye"
    },
    "requestId": "3ed066a9-bff8-461d-b68b-af8d33a1e03a"
  }
}
```

### Application methods

```json
[
  { "type": "EXTERNAL_LINK", "url": "https://company.example/careers/123" },
  { "type": "EMAIL", "email": "jobs@company.example", "publicContactVerified": true },
  { "type": "PHONE", "phone": "+91 90000 00000", "whatsappAuthorized": true, "publicContactVerified": true }
]
```

Set `publicContactVerified` to `true` only if the recruiter publicly shared that contact. Set `whatsappAuthorized` to `true` only if they invited WhatsApp applications.

## Connecting a Custom GPT

1. Create a GPT and open **Configure → Actions → Create new action**.
2. Import the schema from `https://your-domain.com/api/v1/openapi.json`, or paste [`openapi.json`](./openapi.json).
3. Authentication: **API Key → Bearer**, and paste a key created in the admin. Give the key only the scopes the GPT needs. `jobs:read` plus `jobs:write` lets it draft only, and you publish from the admin.
4. In the instructions, tell the GPT to call `getMeta` first, omit unknown fields, never invent contacts, and call `check-duplicate` before creating.

The `servers` URL in the spec comes from `NEXT_PUBLIC_SITE_URL`. Set it before generating the file you paste into the GPT editor.
