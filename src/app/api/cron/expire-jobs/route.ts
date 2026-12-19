import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { expireOverdueJobs } from "@/services/job.service";

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Daily job that marks jobs past their deadline as expired. Vercel Cron sends the CRON_SECRET as a Bearer token. */
export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) return new NextResponse("Unauthorized", { status: 401 });
  try {
    const expired = await expireOverdueJobs();
    await db.analyticsEvent.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 400 * 86_400_000) } },
    }).catch(() => logger.error("analytics retention cleanup failed", {}));
    return NextResponse.json({ expired: expired.length });
  } catch (error) {
    logger.error("expire-jobs cron failed", { error });
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
