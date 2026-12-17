"use client";

import { KeyRoundIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { createApiKeyAction, revokeApiKeyAction } from "@/app/admin/actions";
import { CopyButton } from "@/features/jobs/components/copy-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_SCOPES, API_SCOPE_LABELS, type ApiScope } from "@/config/options";
import { formatDate } from "@/lib/dates";
import { useAdminAction } from "./use-admin-action";

export interface ApiKeyRow { id: string; name: string; prefix: string; scopes: string[]; rateLimitPerMinute: number; lastUsedAt: string | null; expiresAt: string | null; revokedAt: string | null; createdAt: string; createdBy: string | null }

export function ApiKeyManager({ keys }: { keys: ApiKeyRow[] }) {
  const { run, pending } = useAdminAction();
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [scopes, setScopes] = useState<ApiScope[]>(["jobs:read", "jobs:write"]);
  const [error, setError] = useState<string | null>(null);
  const [revoke, setRevoke] = useState<ApiKeyRow | null>(null);

  function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    run(async () => {
      const r = await createApiKeyAction({ name: String(f.get("name")), scopes, rateLimitPerMinute: Number(f.get("rate") || 60), expiresInDays: f.get("days") ? Number(f.get("days")) : null });
      if (!r.ok) setError(r.fieldErrors ? Object.values(r.fieldErrors)[0]! : r.error);
      return r;
    }, { onSuccess: (r) => { setOpen(false); setCreated(r.data!.key); } });
  }

  return (
    <div className="space-y-4">
      <Alert><KeyRoundIcon /><AlertTitle>Keep keys on the server</AlertTitle><AlertDescription>API keys let a tool such as a Custom GPT publish jobs. They are shown once when created, stored only as a one-way hash, and must never be placed in website code.</AlertDescription></Alert>
      {created && (
        <Alert className="border-brand">
          <AlertTitle>Copy your new key now. You won&apos;t see it again.</AlertTitle>
          <AlertDescription>
            <code data-testid="new-api-key" className="my-2 block overflow-x-auto rounded bg-muted p-2 text-xs">{created}</code>
            <div className="flex gap-2"><CopyButton value={created} label="Copy key" successMessage="Key copied" /><Button size="sm" variant="ghost" onClick={() => setCreated(null)}>I&apos;ve saved it</Button></div>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex justify-end"><Button onClick={() => { setError(null); setOpen(true); }}><PlusIcon /> Create API key</Button></div>
      <ul className="divide-y rounded-xl border bg-card">
        {keys.map((k) => {
          const inactive = k.revokedAt || (k.expiresAt && new Date(k.expiresAt) < new Date());
          return (
            <li key={k.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{k.name} {k.revokedAt ? <Badge variant="destructive">Revoked</Badge> : inactive ? <Badge variant="outline">Expired</Badge> : <Badge variant="secondary">Active</Badge>}</p>
                <p className="text-xs text-muted-foreground"><code>{k.prefix}…</code> · {k.scopes.join(", ")} · {k.rateLimitPerMinute}/min · {k.lastUsedAt ? `last used ${formatDate(k.lastUsedAt)}` : "never used"}{k.expiresAt ? ` · expires ${formatDate(k.expiresAt)}` : ""}</p>
              </div>
              {!k.revokedAt && <Button size="sm" variant="outline" onClick={() => setRevoke(k)}>Revoke</Button>}
            </li>
          );
        })}
        {keys.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No API keys yet. The website works fine without any.</li>}
      </ul>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create API key</DialogTitle><DialogDescription>Give it only the permissions it needs.</DialogDescription></DialogHeader>
          <form onSubmit={create} className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="k-name">Name</Label><Input id="k-name" name="name" placeholder="Custom GPT" required /></div>
            <fieldset className="space-y-1.5"><legend className="text-sm font-medium">Permissions</legend>
              {API_SCOPES.map((s) => (
                <label key={s} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={scopes.includes(s)} onChange={() => setScopes((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))} /> {API_SCOPE_LABELS[s]} <code className="text-xs text-muted-foreground">{s}</code></label>
              ))}
            </fieldset>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="k-rate">Requests per minute</Label><Input id="k-rate" name="rate" type="number" min={1} max={600} defaultValue={60} /></div>
              <div className="space-y-1.5"><Label htmlFor="k-days">Expires after (days)</Label><Input id="k-days" name="days" type="number" min={1} max={730} placeholder="Never" /></div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={pending}>Create key</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={revoke !== null} onOpenChange={(o) => !o && setRevoke(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Revoke &quot;{revoke?.name}&quot;?</DialogTitle><DialogDescription>Anything using this key will stop working immediately. This can&apos;t be undone.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setRevoke(null)}>Cancel</Button><Button variant="destructive" disabled={pending} onClick={() => { const id = revoke!.id; setRevoke(null); run(() => revokeApiKeyAction(id)); }}>Revoke key</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
