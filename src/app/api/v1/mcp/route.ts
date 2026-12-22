import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { issuerUrl } from "@/lib/oauth";
import { runTool, tools } from "@/lib/publisher-tools";
import { requireScope } from "@/services/apikey.service";

const versions = ["2025-11-25", "2025-06-18", "2025-03-26", "2026-07-28"];
const server = { capabilities: { tools: {} }, serverInfo: { name: "careerdrop-publisher", version: "1.0.0" } };
const message = z.object({
  jsonrpc: z.literal("2.0"),
  method: z.string(),
  id: z.union([z.string(), z.number().int()]).optional(),
  params: z.record(z.string(), z.unknown()).default({}),
});
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });

function unauthorized() {
  return json({ error: "Bearer authentication required" }, 401, {
    "WWW-Authenticate": `Bearer resource_metadata="${issuerUrl()}/.well-known/oauth-protected-resource", scope="jobs:read jobs:write"`,
  });
}

// Stateless Streamable HTTP: JSON responses, no standalone SSE stream or session.
export function GET() {
  return json({ error: "POST required" }, 405, { Allow: "POST" });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Origin not allowed" }, 403);
  if (!/^Bearer\s+\S+$/i.test(request.headers.get("authorization") ?? "")) return unauthorized();
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return json({ error: "JSON required" }, 415);
  const version = request.headers.get("mcp-protocol-version");
  if (version && !versions.includes(version)) return json({ error: "Unsupported protocol version" }, 400);
  const raw = await request.text();
  if (raw.length > 100_000) return json({ error: "Request too large" }, 413);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  const parsed = message.safeParse(input);
  if (!parsed.success) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } }, 400);
  const { method, id, params } = parsed.data;
  const call = method === "tools/call" && id !== undefined;
  const writing = call && params.name === "createDraft";
  const args = params.arguments ?? {};

  // Persist only the tool result, never the JSON-RPC envelope. Retries may use a new RPC id.
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.delete("idempotency-key");
  if (writing && typeof args === "object" && "idempotencyKey" in args &&
      typeof args.idempotencyKey === "string" && /^[A-Za-z0-9_.:-]{8,128}$/.test(args.idempotencyKey)) {
    headers.set("idempotency-key", args.idempotencyKey);
  }
  const normalized = new Request(request.url, { method: "POST", headers, body: JSON.stringify(args) });
  const response = await handleApi(normalized, { scope: writing ? "jobs:write" : "jobs:read", idempotent: writing }, async ctx => {
    if (writing) requireScope(ctx.key, "jobs:read");
    if (id === undefined) return { status: 200, body: {} };
    switch (method) {
      case "initialize":
        return { status: 200, body: { ...server, protocolVersion: versions.find(v => v === params.protocolVersion) ?? versions[0] } };
      case "server/discover":
        return { status: 200, body: { ...server, supportedVersions: versions } };
      case "ping":
        return { status: 200, body: {} };
      case "tools/list":
        return { status: 200, body: { tools } };
      case "tools/call":
        return { status: 200, body: await runTool(typeof params.name === "string" ? params.name : "", ctx.body, ctx) };
      default:
        return { status: 200, body: null };
    }
  });
  if (response.status === 401) return unauthorized();
  if (!response.ok && (!call || [403, 429].includes(response.status))) return response;
  if (id === undefined) return new Response(null, { status: 202, headers: { "Cache-Control": "no-store" } });
  const data = await response.json();
  if (data === null) return json({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } });
  const result = call ? { content: [{ type: "text", text: JSON.stringify(data) }], isError: !response.ok } : data;
  return json({ jsonrpc: "2.0", id, result });
}
