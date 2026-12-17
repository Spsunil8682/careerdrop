import { absoluteUrl, siteUrl } from "@/config/site";
import { toPublicJob } from "@/lib/job-dto";
import { logger } from "@/lib/logger";
import { buildTelegramChannelPost } from "@/lib/social";
import * as audit from "@/repositories/audit.repository";
import type { JobFullRow } from "@/repositories/job.repository";
import type { Actor } from "@/types/actor";

const API = "https://api.telegram.org";
const TIMEOUT_MS = 5000;
// A public channel handle (@name) or a numeric chat id (-100…).
const CHAT_ID = /^(@[A-Za-z][A-Za-z0-9_]{4,31}|-?\d{5,20})$/;

interface Config { token: string; chatId: string }

/** Auto-posting is on only when both the bot token and the channel are configured (server-side env). */
export function telegramConfig(): Config | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId || !CHAT_ID.test(chatId)) return null;
  return { token, chatId };
}
export const isTelegramConfigured = () => telegramConfig() !== null;
/** The channel handle or id: not secret, shown in the admin so you can see where posts go. */
export const telegramChannel = () => telegramConfig()?.chatId ?? null;

type SendResult = { ok: true; messageId: number } | { ok: false; error: string };

function describeFailure(status: number, description?: string): string {
  const d = (description ?? "").toLowerCase();
  if (status === 401) return "Telegram rejected the bot token. Check TELEGRAM_BOT_TOKEN.";
  if (status === 429) return "Telegram's rate limit was hit. Wait a minute and post again.";
  if (d.includes("chat not found")) return "Channel not found. Check TELEGRAM_CHAT_ID and that the bot was added to the channel.";
  if (status === 403 || d.includes("not enough rights") || d.includes("administrator")) return "The bot isn't an administrator of the channel with permission to post.";
  return `Telegram error ${status}${description ? `: ${description.slice(0, 120)}` : ""}`;
}

async function send(cfg: Config, body: Record<string, unknown>): Promise<SendResult> {
  try {
    const res = await fetch(`${API}/bot${cfg.token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: cfg.chatId, ...body }),
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string; result?: { message_id?: number } } | null;
    if (res.ok && data?.ok && typeof data.result?.message_id === "number") return { ok: true, messageId: data.result.message_id };
    return { ok: false, error: describeFailure(res.status, data?.description) };
  } catch {
    // Deliberately no error detail: network errors can embed the request URL, which contains the bot token.
    return { ok: false, error: "Couldn't reach Telegram (timeout or network error)." };
  }
}

const isLocalSite = () => /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(siteUrl());

export type AnnounceResult =
  | { status: "posted"; messageId: number }
  | { status: "skipped"; reason: string }
  | { status: "failed"; error: string };

/**
 * Posts a published job to the Telegram channel. Never throws, so a Telegram outage can never
 * block or undo publishing. Each job is posted once automatically; `force` is the admin's
 * "post again" button.
 */
export async function announceJob(
  job: JobFullRow,
  ctx: { actor: Actor; requestId?: string },
  opts: { force?: boolean } = {},
): Promise<AnnounceResult> {
  try {
    const cfg = telegramConfig();
    if (!cfg) return { status: "skipped", reason: "Telegram auto-posting isn't configured." };
    if (job.status !== "PUBLISHED") return { status: "skipped", reason: "Only published jobs are posted." };
    if (job.isDemo) return { status: "skipped", reason: "Demo jobs are never posted." };
    if (isLocalSite()) return { status: "skipped", reason: "NEXT_PUBLIC_SITE_URL is a localhost address, so links in the post would be broken." };
    if (!opts.force && (await audit.countAudit({ entityType: "Job", entityId: job.id, action: "telegram.posted" })) > 0)
      return { status: "skipped", reason: "Already posted to Telegram." };

    const url = absoluteUrl(`/jobs/${job.slug}`);
    const sent = await send(cfg, {
      text: buildTelegramChannelPost(toPublicJob(job), url),
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: "View job & apply", url }]] },
    });
    if (sent.ok) {
      await audit.writeAudit({
        actor: ctx.actor, action: "telegram.posted", entityType: "Job", entityId: job.id,
        summary: `Posted "${job.title}" to Telegram`, metadata: { messageId: sent.messageId }, requestId: ctx.requestId,
      });
      return { status: "posted", messageId: sent.messageId };
    }
    logger.warn("telegram post failed", { jobId: job.id, error: sent.error });
    await audit.writeAudit({
      actor: ctx.actor, action: "telegram.failed", entityType: "Job", entityId: job.id,
      summary: sent.error, requestId: ctx.requestId,
    });
    return { status: "failed", error: sent.error };
  } catch (error) {
    logger.error("telegram announce crashed", { jobId: job.id, error });
    return { status: "failed", error: "Unexpected error while posting to Telegram." };
  }
}

/** Sends a one-line message so an admin can confirm the bot and channel are set up correctly. */
export async function sendTelegramTest(): Promise<{ ok: true } | { ok: false; error: string }> {
  const cfg = telegramConfig();
  if (!cfg) return { ok: false, error: "Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID first." };
  const sent = await send(cfg, { text: "✅ CareerDrop is connected. New jobs will be posted here when you publish them." });
  return sent.ok ? { ok: true } : { ok: false, error: sent.error };
}
