"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

export function ThemeProvider({ scriptProps, ...props }: ComponentProps<typeof NextThemesProvider>) {
  // Run the theme initializer before first paint. Client remounts use next-themes' effects.
  const type = typeof window === "undefined" ? "text/javascript" : "text/plain";
  return <NextThemesProvider {...props} scriptProps={{ ...scriptProps, type }} />;
}
