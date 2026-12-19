import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { db } from "@/lib/db";
import { isSafeExternalUrl } from "@/lib/url";
import { trackAfterResponse } from "@/services/events";

const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

/** Schedules click tracking and sends the visitor to the original application page. */
export async function GET(request: Request, ctx: RouteContext<"/go/[methodId]">) {
  const { methodId } = await ctx.params;
  try {
    const method = await db.jobApplicationMethod.findFirst({
      where: { id: methodId, type: "EXTERNAL_LINK", publicContactVerified: true, job: { status: "PUBLISHED" } },
      select: { url: true },
    });
    if (method?.url && isSafeExternalUrl(method.url)) {
      if (request.method === "GET") trackAfterResponse(request.headers, { kind: "apply_click", methodId });
      return NextResponse.redirect(method.url, { status: 302, headers: noStore });
    }
  } catch (error) {
    logger.error("go redirect failed", { error });
  }
  return new NextResponse("This application link is no longer available.", { status: 404, headers: noStore });
}
