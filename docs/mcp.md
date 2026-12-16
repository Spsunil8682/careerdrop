# MCP endpoint (draft-only, OAuth 2.1)

`POST /api/v1/mcp` lets an MCP client such as ChatGPT read CareerDrop's categories and sources, check for duplicates and save **drafts**. It cannot publish, edit, expire, delete or bulk-create. Publishing stays in the admin dashboard.

It is a Netlify function (`netlify/functions/careerdrop-mcp.mjs`, a thin layer over the REST API). The OAuth authorization server lives in the Next.js app next to the admin login. Vercel ignores the `netlify/` folder, so this endpoint is Netlify-only.

## Tools

| Tool | Calls | Notes |
| --- | --- | --- |
| `getMeta` | `GET /api/v1/meta` | Valid category and source slugs. Call first. |
| `checkDuplicate` | `POST /api/v1/jobs/check-duplicate` | Read-only. |
| `createDraft` | `POST /api/v1/jobs` | `action` is forced to `draft`. Needs `confirmed: true` and an idempotency key. Re-checks metadata and duplicates first; exact duplicates are always blocked. |

## Authentication

Two ways in, both sent as `Authorization: Bearer …`. The adapter forwards the token to the REST API, which validates it and its scopes on every call.

1. **OAuth 2.1 (ChatGPT's web connector).** Only a signed-in, active admin can approve a connection.
2. **A static API key** (Admin → API keys) for MCP clients that let you set a header. Give it only `jobs:read` and `jobs:write`.

### How the OAuth flow works

1. ChatGPT calls `/api/v1/mcp` with no token and gets `401` plus `WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource"`.
2. It reads the protected resource metadata, then the authorization server metadata (`/.well-known/oauth-authorization-server`).
3. It registers itself at `/oauth/register` (dynamic client registration, public client, ChatGPT callback URLs only).
4. It sends the admin to `/oauth/authorize` (authorization code + PKCE `S256`, with the `resource` parameter). The admin signs in at the usual admin login if needed, sees what is being granted, and clicks **Allow**.
5. ChatGPT exchanges the code at `/oauth/token` and calls the MCP endpoint with the access token.

### What an OAuth connection can do

- **Scopes:** `jobs:read` and `jobs:write` only. `jobs:publish` and `jobs:expire` cannot be granted this way.
- **Endpoints:** only `GET /api/v1/meta`, `POST /api/v1/jobs/check-duplicate` and `POST /api/v1/jobs`. Every other REST endpoint answers `403` for these tokens, even if a client crafts the request itself.
- **Lifetime:** access tokens last 1 hour; refresh tokens last 30 days and rotate on every use. Presenting an already-used refresh token revokes the whole connection. A deactivated admin's tokens stop working immediately.
- **Storage:** codes, access tokens and refresh tokens are stored only as SHA-256 hashes. A connection shows up in **Admin → API keys** as `OAuth: ChatGPT`; revoke it there at any time.
- **Registration is locked down:** only `https://chatgpt.com/connector_platform_oauth_redirect` and `https://chatgpt.com/connector/oauth/<id>` are accepted as redirect URIs, and registration is rate-limited. To support another host later, change `isAllowedRedirectUri` in `src/lib/oauth.ts`.

## Deploying

Do these in order. The first step matters: the new code reads a new table, so deploy the database change before (or with) the code.

1. **Apply the database migration to Neon** (adds three tables; it is additive, so the old code keeps working). Use the direct, non-pooled connection string:
   ```
   set -a; source .env; set +a
   DATABASE_URL="$DATABASE_URL_UNPOOLED" npm run db:deploy
   ```
2. **Check `NEXT_PUBLIC_SITE_URL` on Netlify.** It must be exactly the public address with no trailing slash, for example `https://careerdrop.netlify.app`. The OAuth issuer and resource are built from it, and ChatGPT compares them character for character.
3. **Commit and push.** Netlify builds from GitHub.
4. **Check the endpoints** once the deploy is live:
   ```
   curl -s https://YOUR-SITE/.well-known/oauth-protected-resource
   curl -s https://YOUR-SITE/.well-known/oauth-authorization-server
   curl -si -X POST https://YOUR-SITE/api/v1/mcp -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"initialize"}'
   ```
   The last one should be `401` with a `WWW-Authenticate: Bearer resource_metadata=…` header.

## Connecting ChatGPT

1. ChatGPT → **Settings → Connectors** (turn on developer mode under **Advanced** if you don't see custom connectors) → **Create**.
2. Name: `CareerDrop Publisher`. MCP server URL: `https://YOUR-SITE/api/v1/mcp`.
3. Authentication: **OAuth**. Leave the client ID and secret empty; ChatGPT registers itself.
4. Click **Create**. A CareerDrop sign-in window opens: sign in as an admin, check the permissions shown, and click **Allow**.
5. In a new chat, enable the connector and ask: "Run getMeta." You should see your categories and sources.
6. Use it: paste a job post, review the preview ChatGPT shows, and confirm. The result is a draft in **Admin → Jobs**; publish it from there.

### If it doesn't connect

- **"Couldn't discover OAuth metadata"** — step 4 of Deploying failed. Check the two `.well-known` URLs return JSON, and that `NEXT_PUBLIC_SITE_URL` matches the address you gave ChatGPT.
- **The sign-in window shows "redirect address isn't registered"** — the connector was created against an older registration; delete it in ChatGPT and create it again.
- **`500` from `/oauth/register`** — the migration (step 1) hasn't been applied to this database.
- **Connected, but tools fail with 401 after an hour** — the refresh token was revoked (for example the key was revoked in the admin). Reconnect.

## Tests

- `npm run test:mcp` — 15 adapter tests with a mocked API.
- `npm test` — includes `tests/unit/oauth.test.ts` and `tests/integration/oauth.test.ts` (PKCE, redirect allowlist, code replay, refresh rotation and reuse detection, scope and endpoint limits).
- `tests/e2e/oauth.spec.ts` — a real browser: login, consent screen, Allow and Cancel, code exchange, and the 403 checks.

`CAREERDROP_API_BASE` overrides the upstream API URL in the adapter for local testing only.
