import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Logo } from "@/components/layout/logo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { currentAdmin } from "@/lib/admin-guard";
import { clientRedirect, checkAuthorizeRequest } from "@/services/oauth.service";
import { decideAction } from "./actions";

export const metadata: Metadata = { title: "Connect to CareerDrop", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const FIELDS = ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "scope", "resource"] as const;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md space-y-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex justify-center"><Logo /></div>
        {children}
      </div>
    </div>
  );
}

async function Consent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const raw = await searchParams;
  const params: Record<string, string | undefined> = {};
  for (const f of FIELDS) {
    const v = raw[f];
    params[f] = Array.isArray(v) ? v[0] : v;
  }

  const check = await checkAuthorizeRequest(params);
  if (!check.ok && "fatal" in check) {
    return (
      <Shell>
        <Alert variant="destructive"><AlertDescription>{check.fatal}</AlertDescription></Alert>
      </Shell>
    );
  }
  if (!check.ok) redirect(clientRedirect(check.redirectUri, { error: check.error, error_description: check.description, state: check.state }));

  const admin = await currentAdmin();
  if (!admin) {
    // Sign in first, then come back to this exact request.
    const qs = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString();
    redirect(`/admin/login?next=${encodeURIComponent(`/oauth/authorize?${qs}`)}`);
  }

  const { request } = check;
  return (
    <Shell>
      <div className="space-y-1 text-center">
        <h1 className="text-xl font-semibold">Connect {request.clientName}?</h1>
        <p className="text-sm text-muted-foreground">Signed in as {admin.email}</p>
      </div>
      <div className="space-y-3 rounded-lg border bg-muted/40 p-4 text-sm">
        <p className="font-medium">{request.clientName} will be able to:</p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Read the list of categories and job sources</li>
          <li>Check whether a job already exists</li>
          <li>Save new jobs as <strong className="text-foreground">drafts</strong></li>
          <li>Submit interview experiences for admin approval</li>
        </ul>
        <p className="font-medium">It will not be able to publish, edit, expire or delete jobs.</p>
      </div>
      <form action={decideAction} className="space-y-3">
        {FIELDS.map((f) => (params[f] ? <input key={f} type="hidden" name={f} value={params[f]} /> : null))}
        <Button type="submit" name="decision" value="allow" size="lg" className="w-full">Allow</Button>
        <Button type="submit" name="decision" value="deny" variant="outline" size="lg" className="w-full">Cancel</Button>
      </form>
      <p className="text-center text-xs text-muted-foreground">You can revoke this any time in Admin → API keys.</p>
    </Shell>
  );
}

export default function AuthorizePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Shell><p className="text-center text-sm text-muted-foreground">Loading…</p></Shell>}>
      <Consent searchParams={searchParams} />
    </Suspense>
  );
}
