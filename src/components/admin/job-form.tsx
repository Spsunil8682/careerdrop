"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { saveJobAction, type JobFormState } from "@/app/admin/actions";
import { buttonClass } from "@/components/ui/button";
import {
  CATEGORIES,
  EXPERIENCE_LEVELS,
  JOB_TYPES,
  WORK_MODES,
} from "@/lib/constants";
import type { JobFormValues } from "@/lib/job-form";
import { cn } from "@/lib/utils";

const inputClass =
  "block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600 focus:outline-none aria-[invalid=true]:ring-red-500";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <legend className="float-left w-full text-base font-semibold text-slate-900">{title}</legend>
      {hint && <p className="clear-both pt-1 text-sm text-slate-600">{hint}</p>}
      <div className="clear-both grid gap-4 pt-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function JobForm({
  jobId,
  initialValues,
}: {
  /** null when creating a new job. */
  jobId: string | null;
  initialValues: JobFormValues;
}) {
  const [state, formAction, pending] = useActionState<JobFormState, FormData>(
    saveJobAction,
    { values: initialValues, errors: {}, attempt: 0 },
  );
  const { values, errors } = state;
  const errorCount = Object.keys(errors).length;

  function Field({
    name,
    label,
    hint,
    wide,
    required,
    children,
  }: {
    name: keyof JobFormValues;
    label: string;
    hint?: string;
    wide?: boolean;
    required?: boolean;
    children: (props: {
      id: string;
      name: string;
      defaultValue: string;
      "aria-invalid": boolean;
      "aria-describedby": string | undefined;
      className: string;
    }) => ReactNode;
  }) {
    const error = errors[name];
    const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
    return (
      <div className={cn(wide && "sm:col-span-2")}>
        <label htmlFor={name} className="block text-sm font-medium text-slate-800">
          {label}
          {!required && <span className="font-normal text-slate-500"> (optional)</span>}
        </label>
        <div className="mt-1.5">
          {children({
            id: name,
            name,
            defaultValue: values[name],
            "aria-invalid": Boolean(error),
            "aria-describedby": describedBy || undefined,
            className: inputClass,
          })}
        </div>
        {hint && (
          <p id={`${name}-hint`} className="mt-1 text-xs text-slate-500">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${name}-error`} className="mt-1 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    );
  }

  const select = (options: { value: string; label: string }[]) =>
    function SelectInput(props: Record<string, unknown>) {
      return (
        <select {...props}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    };

  return (
    <form action={formAction} noValidate className="space-y-6">
      {jobId && <input type="hidden" name="jobId" value={jobId} />}
      {(errorCount > 0 || state.message) && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {state.message ??
            `The job wasn't saved. Fix ${errorCount === 1 ? "the problem" : `the ${errorCount} problems`} marked below and try again.`}
        </div>
      )}

      {/* Re-mount the fields after a failed save so they show what was submitted. */}
      <div key={state.attempt} className="space-y-6">
      <Section title="Job">
        {Field({ name: "title", label: "Job title", required: true, wide: true, children: (p) => <input {...p} type="text" placeholder="Senior Frontend Engineer" /> })}
        {Field({ name: "category", label: "Category", required: true, children: select(CATEGORIES) })}
        {Field({ name: "experience", label: "Experience", required: true, children: select(EXPERIENCE_LEVELS) })}
        {Field({ name: "jobType", label: "Job type", required: true, children: select(JOB_TYPES) })}
        {Field({ name: "workMode", label: "Work mode", required: true, children: select(WORK_MODES) })}
        {Field({ name: "location", label: "Location", required: true, children: (p) => <input {...p} type="text" placeholder="Bengaluru, Karnataka" /> })}
        {Field({ name: "salary", label: "Salary", hint: "Leave empty to show “Not disclosed”.", children: (p) => <input {...p} type="text" placeholder="₹12–18 LPA" /> })}
        {Field({ name: "skills", label: "Skills", wide: true, hint: "Separate skills with commas.", children: (p) => <input {...p} type="text" placeholder="React, TypeScript, Node.js" /> })}
        {Field({
          name: "description",
          label: "Job description",
          required: true,
          wide: true,
          hint: "Leave a blank line between paragraphs. Start a line with “## ” for a heading or “- ” for a bullet point.",
          children: (p) => <textarea {...p} rows={14} className={cn(p.className, "font-mono leading-6")} />,
        })}
      </Section>

      <Section title="Company">
        {Field({ name: "companyName", label: "Company name", required: true, children: (p) => <input {...p} type="text" /> })}
        {Field({ name: "companyWebsite", label: "Company website", children: (p) => <input {...p} type="url" placeholder="https://" /> })}
        {Field({ name: "companyAbout", label: "About the company", wide: true, children: (p) => <textarea {...p} rows={3} /> })}
      </Section>

      <Section
        title="How to apply"
        hint="Fill in every method the employer accepts. “Apply Now” uses the first one available, in this order: application link, LinkedIn, Naukri, email."
      >
        {errors.application && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">
            {errors.application}
          </p>
        )}
        {Field({ name: "applyUrl", label: "Application link", hint: "Company careers page or application form.", children: (p) => <input {...p} type="url" placeholder="https://" /> })}
        {Field({ name: "applyLinkedin", label: "LinkedIn job link", children: (p) => <input {...p} type="url" placeholder="https://www.linkedin.com/jobs/view/…" /> })}
        {Field({ name: "applyNaukri", label: "Naukri job link", children: (p) => <input {...p} type="url" placeholder="https://www.naukri.com/…" /> })}
        {Field({ name: "applyEmail", label: "Application email", hint: "Opens the candidate's email app with the subject filled in.", children: (p) => <input {...p} type="email" /> })}
        {Field({ name: "applyInstructions", label: "Application instructions", wide: true, hint: "For example a deadline, or what to include in the email.", children: (p) => <textarea {...p} rows={3} /> })}
      </Section>

      <Section title="Recruiter / HR contact" hint="Shown on the job page so candidates can reach out directly.">
        {Field({ name: "recruiterName", label: "Name", children: (p) => <input {...p} type="text" /> })}
        {Field({ name: "recruiterDesignation", label: "Designation", children: (p) => <input {...p} type="text" placeholder="HR Manager" /> })}
        {Field({ name: "recruiterEmail", label: "Email", children: (p) => <input {...p} type="email" /> })}
        {Field({ name: "recruiterPhone", label: "Phone", children: (p) => <input {...p} type="tel" placeholder="+91 …" /> })}
      </Section>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="featured"
            defaultChecked={values.featured === "on"}
            className="mt-0.5 size-4 accent-brand-600"
          />
          <span>
            <span className="block text-sm font-medium text-slate-900">Feature this job</span>
            <span className="block text-sm text-slate-600">Featured jobs appear in their own section on the home page.</span>
          </span>
        </label>
      </div>

      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <Link href="/admin" className={buttonClass("ghost", "md")}>
          Cancel
        </Link>
        <button type="submit" name="intent" value="draft" disabled={pending} className={buttonClass("secondary", "md")}>
          Save as draft
        </button>
        <button type="submit" name="intent" value="publish" disabled={pending} className={buttonClass("primary", "md")}>
          {pending ? "Saving…" : jobId ? "Save and publish" : "Publish job"}
        </button>
      </div>
    </form>
  );
}
