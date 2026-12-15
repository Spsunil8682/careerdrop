import { NextResponse } from "next/server";
import { buildOpenApiSpec } from "@/lib/openapi";

/** Public: the spec contains no secrets. Import this URL into a Custom GPT as an Action. */
export function GET() {
  return NextResponse.json(buildOpenApiSpec(), { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
