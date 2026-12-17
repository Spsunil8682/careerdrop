import type { Metadata } from "next";
import { Suspense } from "react";
import { TelegramSetupCard } from "@/features/admin/components/telegram-card";
import { CommunityForm } from "@/features/admin/components/catalog-forms";
import { requireAdmin } from "@/lib/admin-guard";
import { getSettings } from "@/repositories/settings.repository";
import { isTelegramConfigured, telegramChannel } from "@/services/telegram.service";

export const metadata: Metadata = { title: "Community links" };

async function Content() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <div className="space-y-5">
      <CommunityForm initial={{ whatsapp: s.whatsappChannelUrl ?? "", telegram: s.telegramChannelUrl ?? "", email: s.contactEmail ?? "" }} />
      <TelegramSetupCard configured={isTelegramConfigured()} channel={telegramChannel()} />
    </div>
  );
}

export default function Page() {
  return <div className="space-y-5"><div><h1 className="text-2xl font-bold">Community links</h1><p className="text-sm text-muted-foreground">WhatsApp and Telegram channels promoted across the site. Clicks are counted on the overview.</p></div><Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted/40" />}><Content /></Suspense></div>;
}
