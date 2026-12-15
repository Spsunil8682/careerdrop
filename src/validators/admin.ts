import { z } from "zod";
import { API_SCOPES, SOURCE_TYPES } from "@/config/options";
import { emailString, optionalText, safeUrl } from "./common";

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  description: optionalText(300),
  intro: optionalText(1000),
  seoTitle: optionalText(70),
  seoDescription: optionalText(160),
  sortOrder: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
});
export type CategoryForm = z.infer<typeof categoryFormSchema>;

export const sourceFormSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(60),
  type: z.enum(SOURCE_TYPES),
  baseUrl: safeUrl.nullish(),
  isActive: z.boolean(),
});
export type SourceForm = z.infer<typeof sourceFormSchema>;

export const companyFormSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(120),
  websiteUrl: safeUrl.nullish(),
  logoUrl: safeUrl.nullish(),
  careersUrl: safeUrl.nullish(),
  description: optionalText(1000),
});
export type CompanyForm = z.infer<typeof companyFormSchema>;

const channelUrl = (hosts: string[], label: string) =>
  safeUrl.refine((v) => {
    const host = new URL(v).hostname.toLowerCase();
    return hosts.some((h) => host === h || host.endsWith(`.${h}`));
  }, `Enter a ${label} link`);

export const communitySettingsSchema = z.object({
  whatsappChannelUrl: channelUrl(["whatsapp.com", "wa.me"], "WhatsApp").nullish(),
  telegramChannelUrl: channelUrl(["t.me", "telegram.me", "telegram.org"], "Telegram").nullish(),
  contactEmail: emailString.nullish(),
});
export type CommunitySettingsForm = z.infer<typeof communitySettingsSchema>;

export const apiKeyFormSchema = z.object({
  name: z.string().trim().min(2, "Enter a name, for example Custom GPT").max(60),
  scopes: z.array(z.enum(API_SCOPES)).min(1, "Choose at least one permission"),
  rateLimitPerMinute: z.number().int().min(1).max(600),
  expiresInDays: z.number().int().min(1).max(730).nullish(),
});
export type ApiKeyForm = z.infer<typeof apiKeyFormSchema>;

export const loginSchema = z.object({
  email: emailString,
  password: z.string().min(1, "Enter your password").max(200),
});
