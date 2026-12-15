import { buttonVariants } from "@/components/ui/button";
import { TelegramIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { cn } from "@/lib/utils";
import { getCommunityLinks } from "@/services/public-jobs";

type Placement = "nav" | "home" | "jobs" | "job_detail" | "footer" | "mobile_bar" | "category" | "other";

/**
 * Buttons go through /community/[channel], which records the click and redirects to the link set
 * in the admin dashboard. A channel that hasn't been configured renders nothing, never a dead link.
 */
export async function CommunityButtons({
  placement,
  size = "default",
  className,
  stacked = false,
}: {
  placement: Placement;
  size?: "sm" | "default" | "lg";
  className?: string;
  stacked?: boolean;
}) {
  const { whatsapp, telegram } = await getCommunityLinks();
  if (!whatsapp && !telegram) return null;
  const link = (channel: string) => `/community/${channel}?from=${placement}`;
  return (
    <div className={cn("flex gap-2", stacked ? "flex-col" : "flex-col sm:flex-row", className)}>
      {whatsapp && (
        <a href={link("whatsapp")} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size }), "bg-[#25D366] text-[#06210f] hover:bg-[#25D366]/85")}>
          <WhatsAppIcon /> Join WhatsApp Channel
        </a>
      )}
      {telegram && (
        <a href={link("telegram")} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size }), "bg-[#2AABEE] text-[#04202e] hover:bg-[#2AABEE]/85")}>
          <TelegramIcon /> Join Telegram Channel
        </a>
      )}
    </div>
  );
}

export async function hasCommunity(): Promise<boolean> {
  const { whatsapp, telegram } = await getCommunityLinks();
  return Boolean(whatsapp || telegram);
}
