import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { Logo } from "@/components/layout/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

async function RedirectIfSignedIn() {
  await connection();
  if ((await auth())?.user?.id) redirect("/admin");
  return null;
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="space-y-1 text-center">
          <div className="flex justify-center"><Logo /></div>
          <h1 className="pt-2 text-xl font-semibold">Admin sign in</h1>
          <p className="text-sm text-muted-foreground">Authorised administrators only.</p>
        </div>
        <LoginForm />
      </div>
      <Suspense fallback={null}><RedirectIfSignedIn /></Suspense>
    </div>
  );
}
