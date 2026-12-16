# MCP adapter (draft-only)

`netlify/functions/careerdrop-mcp.mjs` exposes CareerDrop to MCP clients such as ChatGPT at `POST /api/v1/mcp` (Netlify only; Vercel ignores the `netlify/` folder). It is a thin layer over the existing REST API and stores no credentials.

## Tools

| Tool | Calls | Notes |
| --- | --- | --- |
| `getMeta` | `GET /api/v1/meta` | Valid category and source slugs. Call first. |
| `checkDuplicate` | `POST /api/v1/jobs/check-duplicate` | Read-only. |
| `createDraft` | `POST /api/v1/jobs` | `action` is forced to `draft`. Needs `confirmed: true` and an idempotency key. Re-checks metadata and duplicates first; exact duplicates are always blocked. |

There is no publish, update, expire or bulk tool. Publishing stays in the admin dashboard.

## Authentication

The caller sends `Authorization: Bearer cd_live_…`. The adapter forwards that header, unchanged, to the fixed CareerDrop API URL and never follows redirects. The REST API checks the key and its scopes on every call.

Create a dedicated key in **Admin → API keys** with only `jobs:read` and `jobs:write`. Without `jobs:publish`, the key cannot publish even if the adapter were changed.

## Connecting ChatGPT

1. MCP server URL: `https://<your-site>/api/v1/mcp` (streamable HTTP).
2. Authentication: Bearer / API key. Enter the key in ChatGPT's secure connection settings, never in chat.
3. Verify with a read call (`getMeta`) before creating anything.

## Tests

```
npm run test:mcp
```

The 12 unit tests mock `fetch`. The adapter was also run once against a real local CareerDrop server: tool discovery, `getMeta`, a draft creation (stored as `DRAFT`, not published), a blocked exact duplicate, and a 403 when the same key tried to publish through the REST API.

`CAREERDROP_API_BASE` overrides the upstream API URL for local testing only.
