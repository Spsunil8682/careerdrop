"use client";

import { SendIcon } from "lucide-react";
import { postToTelegramAction, telegramTestAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminAction } from "./use-admin-action";

export interface TelegramJobStatus { status: "posted" | "failed"; at: string; detail: string | null }

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

/** On a published job: whether it reached the Telegram channel, with a button to (re)post it. */
export function TelegramJobCard({ jobId, configured, channel, last }: { jobId: string; configured: boolean; channel: string | null; last: TelegramJobStatus | null }) {
  const { run, pending } = useAdminAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Telegram channel</CardTitle>
        <CardDescription>
          {configured ? `Published jobs are posted to ${channel} automatically.` : "Auto-posting is off. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to turn it on (see docs/telegram.md)."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        {last?.status === "posted" && <p className="text-sm text-muted-foreground">Posted on {when(last.at)}.</p>}
        {last?.status === "failed" && <p className="text-sm text-destructive">Last attempt failed ({when(last.at)}): {last.detail}</p>}
        {!last && configured && <p className="text-sm text-muted-foreground">Not posted yet.</p>}
        {configured && (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => postToTelegramAction(jobId))}>
            <SendIcon /> {last?.status === "posted" ? "Post again" : "Post to Telegram"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/** On the Community page: shows whether the bot is configured and lets an admin send a test message. */
export function TelegramSetupCard({ configured, channel }: { configured: boolean; channel: string | null }) {
  const { run, pending } = useAdminAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Telegram auto-posting</CardTitle>
        <CardDescription>
          {configured
            ? `On. Each job you publish is posted once to ${channel}. Drafts are never posted.`
            : "Off. Add the bot token and channel as environment variables to turn it on. Steps are in docs/telegram.md."}
        </CardDescription>
      </CardHeader>
      {configured && (
        <CardContent>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => telegramTestAction())}><SendIcon /> Send test message</Button>
        </CardContent>
      )}
    </Card>
  );
}
