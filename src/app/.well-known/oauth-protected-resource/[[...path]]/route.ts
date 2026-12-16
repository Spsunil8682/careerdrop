import { NextResponse } from "next/server";
import { discoveryJson } from "@/lib/oauth-http";
import { MCP_PATH, OAUTH_SCOPES, issuerUrl, resourceUrl } from "@/lib/oauth";

/**
 * RFC 9728 protected resource metadata for the MCP endpoint. Served at the root and at the
 * path-suffixed location, so clients find it however they derive the URL.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  if (path && `/${path.join("/")}` !== MCP_PATH) return new NextResponse(null, { status: 404 });
  return discoveryJson({
    resource: resourceUrl(),
    authorization_servers: [issuerUrl()],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ["header"],
    resource_name: "CareerDrop Publisher (draft-only)",
    resource_documentation: `${issuerUrl()}/api/v1/openapi.json`,
  });
}
