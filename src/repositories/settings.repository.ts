import { db } from "@/lib/db";

export async function getSettings() {
  return (await db.platformSettings.findUnique({ where: { id: "default" } })) ?? {
    id: "default",
    whatsappChannelUrl: null,
    telegramChannelUrl: null,
    contactEmail: null,
    updatedAt: new Date(0),
  };
}

export function saveSettings(data: { whatsappChannelUrl?: string | null; telegramChannelUrl?: string | null; contactEmail?: string | null }) {
  return db.platformSettings.upsert({ where: { id: "default" }, create: { id: "default", ...data }, update: data });
}
