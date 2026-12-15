"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { deleteCategoryAction, deleteSourceAction, saveCategoryAction, saveCommunityAction, saveCompanyAction, saveSourceAction } from "@/app/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { SOURCE_TYPES, SOURCE_TYPE_LABELS, type SourceType } from "@/config/options";
import { useAdminAction } from "./use-admin-action";

type Errors = Record<string, string>;
const blank = (s: string) => (s.trim() === "" ? null : s.trim());

function Row({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{children}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}</div>;
}

/* ── Categories ── */
export interface CategoryRow { id: string; name: string; slug: string; description: string | null; intro: string | null; seoTitle: string | null; seoDescription: string | null; sortOrder: number; isActive: boolean; jobCount: number }

export function CategoryManager({ categories }: { categories: CategoryRow[] }) {
  const { run, pending } = useAdminAction();
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [del, setDel] = useState<CategoryRow | null>(null);

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const values = { name: String(f.get("name")), description: blank(String(f.get("description"))), intro: blank(String(f.get("intro"))), seoTitle: blank(String(f.get("seoTitle"))), seoDescription: blank(String(f.get("seoDescription"))), sortOrder: Number(f.get("sortOrder") || 0), isActive: f.get("isActive") === "on" };
    const id = editing !== "new" && editing ? editing.id : undefined;
    setErrors({});
    run(async () => { const r = await saveCategoryAction({ id, values }); if (!r.ok && r.fieldErrors) setErrors(r.fieldErrors); return r; }, { onSuccess: () => setEditing(null) });
  }
  const cur = editing && editing !== "new" ? editing : null;

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => { setErrors({}); setEditing("new"); }}><PlusIcon /> New category</Button></div>
      <ul className="divide-y rounded-xl border bg-card">
        {categories.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1"><p className="font-medium">{c.name} {!c.isActive && <Badge variant="outline">Hidden</Badge>}</p><p className="text-xs text-muted-foreground">/jobs/category/{c.slug} · {c.jobCount} {c.jobCount === 1 ? "job" : "jobs"} · order {c.sortOrder}</p></div>
            <Button size="sm" variant="outline" onClick={() => { setErrors({}); setEditing(c); }}>Edit</Button>
            <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Delete ${c.name}`} onClick={() => setDel(c)}><Trash2Icon /></Button>
          </li>
        ))}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{cur ? "Edit category" : "New category"}</DialogTitle><DialogDescription>Shown on the home page, filters and its own landing page.</DialogDescription></DialogHeader>
          <form key={cur?.id ?? "new"} onSubmit={save} className="space-y-3">
            <Row id="c-name" label="Name" error={errors.name}><Input id="c-name" name="name" defaultValue={cur?.name} required /></Row>
            <Row id="c-desc" label="Short description" error={errors.description}><Input id="c-desc" name="description" defaultValue={cur?.description ?? ""} /></Row>
            <Row id="c-intro" label="Intro text for the landing page" error={errors.intro}><Textarea id="c-intro" name="intro" rows={3} defaultValue={cur?.intro ?? ""} /></Row>
            <Row id="c-st" label="SEO title" error={errors.seoTitle}><Input id="c-st" name="seoTitle" maxLength={70} defaultValue={cur?.seoTitle ?? ""} /></Row>
            <Row id="c-sd" label="SEO description" error={errors.seoDescription}><Input id="c-sd" name="seoDescription" maxLength={160} defaultValue={cur?.seoDescription ?? ""} /></Row>
            <Row id="c-order" label="Sort order" error={errors.sortOrder}><Input id="c-order" name="sortOrder" type="number" min={0} defaultValue={cur?.sortOrder ?? 100} /></Row>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={cur?.isActive ?? true} className="size-4 accent-brand" /> Visible on the site</label>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={pending}>Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={del !== null} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete {del?.name}?</DialogTitle><DialogDescription>{del && del.jobCount > 0 ? `${del.jobCount} job(s) use this category, so it can't be deleted. Hide it instead.` : "This can't be undone."}</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setDel(null)}>Cancel</Button><Button variant="destructive" disabled={pending || (del?.jobCount ?? 0) > 0} onClick={() => { const id = del!.id; setDel(null); run(() => deleteCategoryAction(id)); }}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Sources ── */
export interface SourceRow { id: string; name: string; slug: string; type: SourceType; baseUrl: string | null; isActive: boolean; jobCount: number }

export function SourceManager({ sources }: { sources: SourceRow[] }) {
  const { run, pending } = useAdminAction();
  const [editing, setEditing] = useState<SourceRow | "new" | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [del, setDel] = useState<SourceRow | null>(null);
  const cur = editing && editing !== "new" ? editing : null;
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const values = { name: String(f.get("name")), type: String(f.get("type")), baseUrl: blank(String(f.get("baseUrl"))), isActive: f.get("isActive") === "on" };
    setErrors({});
    run(async () => { const r = await saveSourceAction({ id: cur?.id, values }); if (!r.ok && r.fieldErrors) setErrors(r.fieldErrors); return r; }, { onSuccess: () => setEditing(null) });
  }
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => { setErrors({}); setEditing("new"); }}><PlusIcon /> New source</Button></div>
      <ul className="divide-y rounded-xl border bg-card">
        {sources.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1"><p className="font-medium">{s.name} {!s.isActive && <Badge variant="outline">Inactive</Badge>}</p><p className="text-xs text-muted-foreground">{SOURCE_TYPE_LABELS[s.type]} · {s.jobCount} {s.jobCount === 1 ? "job" : "jobs"}{s.baseUrl ? ` · ${s.baseUrl}` : ""}</p></div>
            <Button size="sm" variant="outline" onClick={() => { setErrors({}); setEditing(s); }}>Edit</Button>
            <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Delete ${s.name}`} onClick={() => setDel(s)}><Trash2Icon /></Button>
          </li>
        ))}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{cur ? "Edit source" : "New source"}</DialogTitle></DialogHeader>
          <form key={cur?.id ?? "new"} onSubmit={save} className="space-y-3">
            <Row id="s-name" label="Name" error={errors.name}><Input id="s-name" name="name" defaultValue={cur?.name} required /></Row>
            <Row id="s-type" label="Type" error={errors.type}><NativeSelect id="s-type" name="type" defaultValue={cur?.type ?? "JOB_BOARD"}>{SOURCE_TYPES.map((t) => <option key={t} value={t}>{SOURCE_TYPE_LABELS[t]}</option>)}</NativeSelect></Row>
            <Row id="s-url" label="Website" error={errors.baseUrl}><Input id="s-url" name="baseUrl" type="url" placeholder="https://" defaultValue={cur?.baseUrl ?? ""} /></Row>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={cur?.isActive ?? true} className="size-4 accent-brand" /> Active</label>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={pending}>Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={del !== null} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete {del?.name}?</DialogTitle><DialogDescription>{del && del.jobCount > 0 ? `${del.jobCount} job(s) use this source, so it can't be deleted. Mark it inactive instead.` : "This can't be undone."}</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setDel(null)}>Cancel</Button><Button variant="destructive" disabled={pending || (del?.jobCount ?? 0) > 0} onClick={() => { const id = del!.id; setDel(null); run(() => deleteSourceAction(id)); }}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Companies ── */
export interface CompanyRow { id: string; name: string; slug: string; websiteUrl: string | null; logoUrl: string | null; careersUrl: string | null; description: string | null; jobCount: number }

export function CompanyManager({ companies }: { companies: CompanyRow[] }) {
  const { run, pending } = useAdminAction();
  const [editing, setEditing] = useState<CompanyRow | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const values = { name: String(f.get("name")), websiteUrl: blank(String(f.get("websiteUrl"))), logoUrl: blank(String(f.get("logoUrl"))), careersUrl: blank(String(f.get("careersUrl"))), description: blank(String(f.get("description"))) };
    setErrors({});
    run(async () => { const r = await saveCompanyAction({ id: editing!.id, values }); if (!r.ok && r.fieldErrors) setErrors(r.fieldErrors); return r; }, { onSuccess: () => setEditing(null) });
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Companies are created automatically when you add a job. Edit their details here.</p>
      <ul className="divide-y rounded-xl border bg-card">
        {companies.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1"><p className="font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.jobCount} {c.jobCount === 1 ? "job" : "jobs"}{c.websiteUrl ? ` · ${c.websiteUrl}` : ""}</p></div>
            <Button size="sm" variant="outline" onClick={() => { setErrors({}); setEditing(c); }}>Edit</Button>
          </li>
        ))}
        {companies.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No companies yet.</li>}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit {editing?.name}</DialogTitle></DialogHeader>
          <form key={editing?.id} onSubmit={save} className="space-y-3">
            <Row id="co-name" label="Name" error={errors.name}><Input id="co-name" name="name" defaultValue={editing?.name} required /></Row>
            <Row id="co-web" label="Website" error={errors.websiteUrl}><Input id="co-web" name="websiteUrl" type="url" defaultValue={editing?.websiteUrl ?? ""} /></Row>
            <Row id="co-logo" label="Logo URL" error={errors.logoUrl}><Input id="co-logo" name="logoUrl" type="url" defaultValue={editing?.logoUrl ?? ""} /></Row>
            <Row id="co-car" label="Careers page" error={errors.careersUrl}><Input id="co-car" name="careersUrl" type="url" defaultValue={editing?.careersUrl ?? ""} /></Row>
            <Row id="co-desc" label="About the company" error={errors.description}><Textarea id="co-desc" name="description" rows={4} defaultValue={editing?.description ?? ""} /></Row>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={pending}>Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Community links ── */
export function CommunityForm({ initial }: { initial: { whatsapp: string; telegram: string; email: string } }) {
  const { run, pending } = useAdminAction();
  const [errors, setErrors] = useState<Errors>({});
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErrors({});
    run(async () => {
      const r = await saveCommunityAction({ whatsappChannelUrl: blank(String(f.get("whatsapp"))), telegramChannelUrl: blank(String(f.get("telegram"))), contactEmail: blank(String(f.get("email"))) });
      if (!r.ok && r.fieldErrors) setErrors({ whatsapp: r.fieldErrors.whatsappChannelUrl ?? "", telegram: r.fieldErrors.telegramChannelUrl ?? "", email: r.fieldErrors.contactEmail ?? "" });
      return r;
    });
  }
  return (
    <form onSubmit={save} className="max-w-xl space-y-4">
      <Row id="wa" label="WhatsApp channel link" error={errors.whatsapp}><Input id="wa" name="whatsapp" type="url" placeholder="https://whatsapp.com/channel/…" defaultValue={initial.whatsapp} /></Row>
      <Row id="tg" label="Telegram channel link" error={errors.telegram}><Input id="tg" name="telegram" type="url" placeholder="https://t.me/…" defaultValue={initial.telegram} /></Row>
      <Row id="ce" label="Public contact email" error={errors.email}><Input id="ce" name="email" type="email" defaultValue={initial.email} /></Row>
      <p className="text-sm text-muted-foreground">Leave a link blank to hide that channel everywhere on the site. Nothing placeholder or broken is ever shown to visitors. The contact email appears on the Contact page.</p>
      <Button type="submit" disabled={pending}>Save</Button>
    </form>
  );
}
