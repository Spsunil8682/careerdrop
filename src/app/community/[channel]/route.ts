import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { isSafeExternalUrl } from "@/lib/url";
import { trackAfterResponse } from "@/services/events";
import { getCommunityLinks } from "@/services/public-jobs";

const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

/** Records a community click and redirects to the channel link configured in the admin dashboard. */
export async function GET(request: Request, ctx: RouteContext<"/community/[channel]">) {
  const { channel } = await ctx.params;
  const url = new URL(request.url);
  const fallback = NextResponse.redirect(new URL("/community", url), { status: 302, headers: noStore });
  try {
    const links = await getCommunityLinks();
    const target = channel === "whatsapp" ? links.whatsapp : channel === "telegram" ? links.telegram : null;
    if (!target || !isSafeExternalUrl(target)) return fallback;
    if (request.method === "GET") trackAfterResponse(request.headers, {
      kind: channel === "telegram" ? "telegram_click" : "whatsapp_click",
      placement: url.searchParams.get("from") ?? "other",
    });
    return NextResponse.redirect(target, { status: 302, headers: noStore });
  } catch (error) {
    logger.error("community redirect failed", { error });
    return fallback;
  }
}
