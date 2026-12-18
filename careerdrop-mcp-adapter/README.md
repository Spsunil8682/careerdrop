# CareerDrop draft-only MCP adapter

The supplied CareerDrop v1.0.0 OpenAPI spec documents REST endpoints, not an MCP server. This is a proposed, locally mock-tested Netlify Functions adapter for the existing backend, not a deployed or authenticated endpoint.

## Install into your project

1. Copy `netlify/functions/careerdrop-mcp.mjs` into the functions directory in the existing CareerDrop repository. The default Netlify directory is `netlify/functions`; if you already use another configured directory, use that one instead. Keep your current build and routes intact.
2. The function's proposed route is `/api/v1/mcp`. Check for routing conflicts and deploy via your existing Netlify deployment process. Adjust the route only if a real conflict exists. It requires no additional npm dependencies, using runtime Web Request/Response and fetch APIs.
3. The adapter forwards the incoming `Authorization: Bearer ...` header only to fixed documented CareerDrop API URLs, without following redirects. It has no embedded secret. Generate a dedicated key in the CareerDrop admin dashboard with `jobs:read` and `jobs:write` only; do not grant publish or expire scopes. Never commit or paste the key into chat.
4. Verify your actual deployed MCP URL and give ChatGPT the URL (not the key). After the endpoint is verified, update the existing CareerDrop Publisher with a streamable HTTP MCP configuration and bearer API-key authentication. Enter the key in the secure plugin connection UI. If secure bearer connection is not available, stop rather than using chat or embedding credentials.

## Behavior

- submitInterview → POST /api/v1/interviews for pending admin review.
- getMeta → GET /api/v1/meta.
- checkDuplicate → POST /api/v1/jobs/check-duplicate.
- createDraft → POST /api/v1/jobs with action forced to draft. Only exact approved job data and an idempotency key. Rechecks metadata and duplicate results; exact matches always block. Possible matches require explicit resolution of the exact currently returned IDs.
- The skill requires a structured preview and direct user confirmation. The adapter requires a confirmation assertion; it cannot independently observe a user's chat confirmation or prove source provenance. Keep the workflow's explicit review gate enabled.
- Credentials are required in the Authorization header, and real API authorization is checked by the upstream API on each tool call. Only tool schema discovery can be performed with an otherwise unvalidated bearer header; no job data is exposed through discovery.
- No publish, update, expire, or bulk operations are exposed.
- A failed or ambiguous write must not be treated as success or retried automatically.

## Testing and verification

Run the supplied mock tests from this package with a modern Node.js runtime:
```
node --test tests/adapter.test.mjs
```
The 12 tests passed before delivery. They mock fetch and do not create real jobs. After deployment, verify tool discovery and a successful authenticated getMeta read. Do not create a test job without the owner's explicit approval. If the deployed host or MCP client's protocol behavior differs, adjust and re-test; this adapter has not received end-to-end MCP host validation.

References:
- API documentation supplied by CareerDrop owner: https://careerdrop.netlify.app/api/v1/openapi.json
- Netlify function configuration: https://docs.netlify.com/build/functions/configuration/

## Interview experiences

Deploy the adapter together with the CareerDrop API and refresh the ChatGPT connector's tool list. Verify that `submitInterview` appears. For GPT Actions, refresh the schema from `/api/v1/openapi.json`.

Preview the company name, role, total round count and any supplied round details. Omit personal fields unless the contributor requests attribution. After confirmation, call `submitInterview` with `confirmed: true` and a unique idempotency key. Only an ID with status `PENDING` confirms a submission. Check `/admin/interviews` before retrying an uncertain write. Only an admin can approve publication.
