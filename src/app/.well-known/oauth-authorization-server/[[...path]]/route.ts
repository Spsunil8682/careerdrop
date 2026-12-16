import { NextResponse } from "next/server";
import { discoveryJson } from "@/lib/oauth-http";
import { OAUTH_SCOPES, issuerUrl } from "@/lib/oauth";

/** RFC 8414 authorization server metadata. */
export async function GET(_request: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  if (path?.length) return new NextResponse(null, { status: 404 });
  const iss = issuerUrl();
  return discoveryJson({
    issuer: iss,
    authorization_endpoint: `${iss}/oauth/authorize`,
    token_endpoint: `${iss}/oauth/token`,
    registration_endpoint: `${iss}/oauth/register`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [...OAUTH_SCOPES],
    authorization_response_iss_parameter_supported: true,
  });
}
