import { NextResponse } from "next/server";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { clientKey, rateLimit } from "@/lib/ratelimit";
import { trackApplicationClick, trackJobView } from "@/services/tracking.service";

const body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("view"), jobId: z.string().min(1).max(40) }),
  z.object({ type: z.literal("apply"), methodId: z.string().min(1).max(40) }),
]);

const ok = () => new NextResponse(null, { status: 204 });

/** Anonymous analytics beacon. Same-origin only, rate limited, and stores only job/method ids. */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return new NextResponse(null, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > 1024) return new NextResponse(null, { status: 413 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  try {
    const rl = await rateLimit({ key: `track:${clientKey(request.headers)}`, limit: 120, windowSeconds: 60 });
    if (!rl.allowed) return new NextResponse(null, { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } });
    const ua = request.headers.get("user-agent");
    if (parsed.data.type === "view") await trackJobView(parsed.data.jobId, request.headers.get("referer"), ua);
    else await trackApplicationClick(parsed.data.methodId, ua);
  } catch (error) {
    logger.error("track failed", { error });
  }
  return ok();
}
