"use client";

import { AlertTriangleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm, useWatch, type FieldPath } from "react-hook-form";
import { toast } from "sonner";
import { saveJobAction } from "@/app/admin/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS, SALARY_PERIODS, SALARY_PERIOD_LABELS, WORK_MODES, WORK_MODE_LABELS } from "@/config/options";
import { emptyMethod, EMPTY_JOB, payloadPathToField, valuesToPayload, type JobFormValues } from "./job-form-values";

interface DuplicateInfo { id: string; slug: string; title: string; company: string; status: string; level: "exact" | "possible" }
interface Props {
  jobId?: string;
  initial?: JobFormValues;
  categories: { slug: string; name: string }[];
  sources: { slug: string; name: string }[];
  status?: string;
}

function Field({ label, htmlFor, hint, error, children, className }: { label: string; htmlFor: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className ? `space-y-1.5 ${className}` : "space-y-1.5"}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${htmlFor}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function JobForm({ jobId, initial = EMPTY_JOB, categories, sources, status }: Props) {
  const router = useRouter();
  const form = useForm<JobFormValues>({ defaultValues: initial });
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = form;
  const methods = useFieldArray({ control, name: "methods" });
  const [lastIntent, setLastIntent] = useState<"draft" | "publish">("draft");
  const [banner, setBanner] = useState<{ kind: "error" | "duplicate" | "possible" | "issues"; text: string; items?: string[]; matches?: DuplicateInfo[] } | null>(null);
  const err = (name: string) => (errors as Record<string, { message?: string } | undefined>)[name]?.message;
  const fieldErr = (path: string) => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], errors as unknown) as { message?: string } | undefined;

  async function submit(intent: "draft" | "publish", values: JobFormValues, confirmNotDuplicate = false) {
    setBanner(null);
    setLastIntent(intent);
    const result = await saveJobAction({ id: jobId, intent, confirmNotDuplicate, payload: valuesToPayload(values) });
    if (result.ok) {
      toast.success(result.message);
      router.push(`/admin/jobs/${result.data!.id}?saved=${intent}`);
      router.refresh();
      return;
    }
    if (result.fieldErrors) {
      for (const [path, message] of Object.entries(result.fieldErrors)) setError(payloadPathToField(path) as FieldPath<JobFormValues>, { message });
      setBanner({ kind: "error", text: "Some fields need your attention. They're marked in red below." });
      document.getElementById("form-banner")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const matches = (result.details?.matches as DuplicateInfo[] | undefined) ?? [];
    if (result.code === "DUPLICATE_JOB") setBanner({ kind: "duplicate", text: "This job already exists, so it wasn't saved.", matches });
    else if (result.code === "POSSIBLE_DUPLICATE") setBanner({ kind: "possible", text: "A very similar job already exists. Check before adding another.", matches });
    else if (result.code === "NOT_PUBLISHABLE") {
      const issues = (result.details?.issues as { field: string; message: string }[] | undefined) ?? [];
      for (const i of issues) setError(payloadPathToField(i.field) as FieldPath<JobFormValues>, { message: i.message });
      setBanner({ kind: "issues", text: "This job can't be published yet. Fix these, or save it as a draft.", items: issues.map((i) => i.message) });
    } else setBanner({ kind: "error", text: result.error });
    document.getElementById("form-banner")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const draft = handleSubmit((v) => submit("draft", v));
  const publish = handleSubmit((v) => submit("publish", v));
  const confirmSave = handleSubmit((v) => submit(lastIntent, v, true));
  const types = useWatch({ control, name: "methods" });

  return (
    <form onSubmit={draft} noValidate className="space-y-6">
      <div id="form-banner" aria-live="polite">
        {banner && (
          <Alert variant={banner.kind === "possible" ? "default" : "destructive"}>
            <AlertTriangleIcon />
            <AlertTitle>{banner.text}</AlertTitle>
            <AlertDescription>
              {banner.items && <ul className="list-disc pl-5">{banner.items.map((i) => <li key={i}>{i}</li>)}</ul>}
              {banner.matches && banner.matches.length > 0 && (
                <ul className="mt-1 space-y-1">
                  {banner.matches.map((m) => <li key={m.id}><a className="underline" href={`/admin/jobs/${m.id}`} target="_blank" rel="noreferrer">{m.title} at {m.company}</a> ({m.status.toLowerCase()}, {m.level} match)</li>)}
                </ul>
              )}
              {banner.kind === "possible" && <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => confirmSave()}>This is a different job. Save anyway</Button>}
            </AlertDescription>
          </Alert>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle>Basics</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Job title" htmlFor="title" error={err("title")} className="sm:col-span-2"><Input id="title" {...register("title")} aria-invalid={!!err("title")} aria-describedby={err("title") ? "title-error" : undefined} /></Field>
          <Field label="Company" htmlFor="companyName" error={err("companyName")}><Input id="companyName" {...register("companyName")} aria-invalid={!!err("companyName")} /></Field>
          <Field label="Category" htmlFor="categorySlug" error={err("categorySlug")} hint="Required to publish."><NativeSelect id="categorySlug" {...register("categorySlug")}><option value="">None</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</NativeSelect></Field>
          <Field label="Company website" htmlFor="companyWebsite" error={err("companyWebsite")}><Input id="companyWebsite" type="url" placeholder="https://" {...register("companyWebsite")} /></Field>
          <Field label="Company logo URL" htmlFor="companyLogo" error={err("companyLogo")} hint="Optional. Initials are shown without one."><Input id="companyLogo" type="url" placeholder="https://" {...register("companyLogo")} /></Field>
          <Field label="Work mode" htmlFor="workMode"><NativeSelect id="workMode" {...register("workMode")}>{WORK_MODES.map((m) => <option key={m} value={m}>{WORK_MODE_LABELS[m]}</option>)}</NativeSelect></Field>
          <Field label="Employment type" htmlFor="employmentType"><NativeSelect id="employmentType" {...register("employmentType")}>{EMPLOYMENT_TYPES.map((t) => <option key={t} value={t}>{EMPLOYMENT_TYPE_LABELS[t]}</option>)}</NativeSelect></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Location, experience and salary</CardTitle><CardDescription>Leave anything unknown blank. Nothing is guessed.</CardDescription></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <Field label="Location (as shown)" htmlFor="location" error={err("location")} className="sm:col-span-4"><Input id="location" placeholder="Bengaluru, Karnataka (Hybrid)" {...register("location")} /></Field>
          <Field label="City" htmlFor="city" error={err("city")}><Input id="city" {...register("city")} /></Field>
          <Field label="State" htmlFor="state" error={err("state")}><Input id="state" {...register("state")} /></Field>
          <Field label="Country code" htmlFor="country" error={err("country")} hint="For example IN"><Input id="country" maxLength={2} {...register("country")} /></Field>
          <span className="hidden sm:block" />
          <Field label="Min experience (years)" htmlFor="experienceMin" error={err("experienceMin")}><Input id="experienceMin" type="number" min={0} max={40} {...register("experienceMin")} /></Field>
          <Field label="Max experience (years)" htmlFor="experienceMax" error={err("experienceMax")}><Input id="experienceMax" type="number" min={0} max={40} {...register("experienceMax")} /></Field>
          <span className="hidden sm:col-span-2 sm:block" />
          <Field label="Min salary" htmlFor="salaryMin" error={err("salaryMin")}><Input id="salaryMin" type="number" min={0} {...register("salaryMin")} /></Field>
          <Field label="Max salary" htmlFor="salaryMax" error={err("salaryMax")}><Input id="salaryMax" type="number" min={0} {...register("salaryMax")} /></Field>
          <Field label="Currency" htmlFor="salaryCurrency" error={err("salaryCurrency")}><Input id="salaryCurrency" maxLength={3} {...register("salaryCurrency")} /></Field>
          <Field label="Per" htmlFor="salaryPeriod" error={err("salaryPeriod")}><NativeSelect id="salaryPeriod" {...register("salaryPeriod")}><option value="">Select</option>{SALARY_PERIODS.map((p) => <option key={p} value={p}>{SALARY_PERIOD_LABELS[p]}</option>)}</NativeSelect></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Description</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Field label="Job description" htmlFor="description" error={err("description")} hint="At least 80 characters to publish. Separate paragraphs with a blank line."><Textarea id="description" rows={9} {...register("description")} /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Responsibilities" htmlFor="responsibilities" error={err("responsibilities")} hint="One per line."><Textarea id="responsibilities" rows={6} {...register("responsibilities")} /></Field>
            <Field label="Qualifications" htmlFor="qualifications" error={err("qualifications")} hint="One per line."><Textarea id="qualifications" rows={6} {...register("qualifications")} /></Field>
          </div>
          <Field label="Skills" htmlFor="skills" error={err("skills")} hint="Comma separated, for example React, TypeScript, Node.js"><Input id="skills" {...register("skills")} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Source</CardTitle><CardDescription>Where the job was found, for attribution.</CardDescription></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Source" htmlFor="sourceSlug" error={err("sourceSlug")}><NativeSelect id="sourceSlug" {...register("sourceSlug")}><option value="">Unknown</option>{sources.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</NativeSelect></Field>
          <Field label="Original posting URL" htmlFor="sourceUrl" error={err("sourceUrl")} hint="Used to detect duplicates."><Input id="sourceUrl" type="url" placeholder="https://" {...register("sourceUrl")} /></Field>
          <Field label="Originally posted on" htmlFor="originalPostedAt" error={err("originalPostedAt")} hint="Only if known."><Input id="originalPostedAt" type="date" {...register("originalPostedAt")} /></Field>
          <Field label="Application deadline" htmlFor="expiresAt" error={err("expiresAt")} hint="The job expires automatically after this date."><Input id="expiresAt" type="date" {...register("expiresAt")} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>How to apply</CardTitle><CardDescription>Add every way a candidate can apply. At least one is needed to publish.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {methods.fields.map((field, i) => {
            const t = types?.[i]?.type ?? field.type;
            const e = (k: string) => fieldErr(`methods.${i}.${k}`)?.message;
            return (
              <fieldset key={field.id} className="space-y-3 rounded-xl border p-4">
                <legend className="px-1 text-sm font-medium">Method {i + 1}</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[12rem_1fr]">
                  <Field label="Type" htmlFor={`m-type-${i}`}><NativeSelect id={`m-type-${i}`} {...register(`methods.${i}.type`)}><option value="EXTERNAL_LINK">External link</option><option value="EMAIL">Recruiter email</option><option value="PHONE">Phone / WhatsApp</option></NativeSelect></Field>
                  {t === "EXTERNAL_LINK" && <Field label="Application URL" htmlFor={`m-url-${i}`} error={e("url")} hint="Company careers page, LinkedIn, Naukri, Indeed…"><Input id={`m-url-${i}`} type="url" placeholder="https://" {...register(`methods.${i}.url`)} /></Field>}
                  {t === "EMAIL" && <Field label="Recruiter email" htmlFor={`m-email-${i}`} error={e("email")}><Input id={`m-email-${i}`} type="email" {...register(`methods.${i}.email`)} /></Field>}
                  {t === "PHONE" && <Field label="Phone number" htmlFor={`m-phone-${i}`} error={e("phone")} hint="Include the country code, for example +91 98765 43210"><Input id={`m-phone-${i}`} type="tel" {...register(`methods.${i}.phone`)} /></Field>}
                </div>
                {t === "EXTERNAL_LINK" && <Field label="Button note (optional)" htmlFor={`m-label-${i}`} error={e("label")} hint="Shown as the platform name. Detected from the URL if blank."><Input id={`m-label-${i}`} {...register(`methods.${i}.label`)} /></Field>}
                {t !== "EXTERNAL_LINK" && (
                  <div className="space-y-2 rounded-lg bg-muted/50 p-3 text-sm">
                    <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 size-4 accent-brand" {...register(`methods.${i}.publicContactVerified`)} /><span><strong>Shared publicly for applications.</strong> I confirmed the recruiter or company published this for receiving applications. Without this it stays hidden from visitors.</span></label>
                    {t === "PHONE" && <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 size-4 accent-brand" {...register(`methods.${i}.whatsappAuthorized`)} /><span><strong>WhatsApp allowed.</strong> The recruiter said candidates may apply via WhatsApp.</span></label>}
                  </div>
                )}
                {methods.fields.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => methods.remove(i)}><Trash2Icon /> Remove</Button>}
              </fieldset>
            );
          })}
          {err("methods") && <p role="alert" className="text-sm text-destructive">{err("methods")}</p>}
          <Button type="button" variant="outline" size="sm" onClick={() => methods.append(emptyMethod())} disabled={methods.fields.length >= 6}><PlusIcon /> Add another method</Button>
          <Field label="Application instructions" htmlFor="applicationInstructions" error={err("applicationInstructions")} hint="Optional. For example “Mention referral code ABC” or “Send your portfolio”."><Textarea id="applicationInstructions" rows={3} {...register("applicationInstructions")} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Search appearance and featuring</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="SEO title" htmlFor="seoTitle" error={err("seoTitle")} hint="Optional. Up to 70 characters. Generated if blank."><Input id="seoTitle" maxLength={70} {...register("seoTitle")} /></Field>
          <Field label="SEO description" htmlFor="seoDescription" error={err("seoDescription")} hint="Optional. Up to 160 characters."><Input id="seoDescription" maxLength={160} {...register("seoDescription")} /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="size-4 accent-brand" {...register("isFeatured")} /> Feature this job on the home page</label>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 p-3 backdrop-blur lg:-mx-6 lg:px-6">
        <Button type="button" variant="ghost" onClick={() => router.push("/admin/jobs")}>Cancel</Button>
        <Button type="submit" variant="outline" disabled={isSubmitting}>{isSubmitting ? "Saving…" : status === "PUBLISHED" ? "Save changes" : "Save draft"}</Button>
        <Button type="button" onClick={() => publish()} disabled={isSubmitting}>{status === "PUBLISHED" ? "Save and keep published" : "Publish"}</Button>
      </div>
    </form>
  );
}
