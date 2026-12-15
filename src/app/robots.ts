import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/go/", "/community/whatsapp", "/community/telegram"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
