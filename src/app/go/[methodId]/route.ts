import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { clientKey, rateLimit } from "@/lib/ratelimit";
import { isSafeExternalUrl } from "@/lib/url";
import { trackApplicationClick } from "@/services/tracking.service";

const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

/** Records an apply click, then sends the visitor to the original application page. */
export async function GET(request: Request, ctx: RouteContext<"/go/[methodId]">) {
  const { methodId } = await ctx.params;
  try {
    const rl = await rateLimit({ key: `go:${clientKey(request.headers)}`, limit: 60, windowSeconds: 60 });
    // Over the limit we still redirect (the visitor shouldn't be blocked); we just don't count the click.
    const method = rl.allowed
      ? await trackApplicationClick(methodId, request.headers.get("user-agent"))
      : null;
    const target = method?.type === "EXTERNAL_LINK" ? method.url : null;
    if (target && isSafeExternalUrl(target)) return NextResponse.redirect(target, { status: 302, headers: noStore });
    if (!rl.allowed) {
      const { db } = await import("@/lib/db");
      const m = await db.jobApplicationMethod.findFirst({ where: { id: methodId, type: "EXTERNAL_LINK", publicContactVerified: true, job: { status: "PUBLISHED" } }, select: { url: true } });
      if (m?.url && isSafeExternalUrl(m.url)) return NextResponse.redirect(m.url, { status: 302, headers: noStore });
    }
  } catch (error) {
    logger.error("go redirect failed", { error });
  }
  return new NextResponse("This application link is no longer available.", { status: 404, headers: noStore });
}
