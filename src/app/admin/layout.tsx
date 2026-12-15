import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | CareerDrop Admin" }, robots: { index: false, follow: false } };

/** Shared by the login page and the signed-in panel. The panel's chrome lives in (panel)/layout.tsx. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
