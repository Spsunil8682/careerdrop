import type { SVGProps } from "react";

const base = { width: "1em", height: "1em", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M3 21l1.65-4.9A9 9 0 1 1 8 19.6L3 21Z" />
      <path d="M9 9.5c.5 2 2.5 4 5 5l1.5-1.2-2-1.3-1 .8a4 4 0 0 1-2-2l.8-1-1.3-2L9 9.5Z" />
    </svg>
  );
}

export function TelegramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M21.5 3.5 2.8 10.7c-.9.4-.9 1.1-.2 1.3l4.7 1.5 1.8 5.5c.2.6.4.7.9.4l2.6-2.1 4.9 3.6c.9.5 1.5.2 1.7-.8L22 4.7c.3-1.2-.4-1.7-1.5-1.2Z" />
      <path d="m7.3 13.5 9.9-6.1" />
    </svg>
  );
}

export function LinkedInIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" />
    </svg>
  );
}
