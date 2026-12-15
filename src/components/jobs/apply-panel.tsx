import { buttonClass } from "@/components/ui/button";
import { ExternalLinkIcon, MailIcon, PhoneIcon } from "@/components/ui/icons";
import { getApplyMethods, mailtoHref, type ApplyMethod } from "@/lib/apply";
import type { Job } from "@/types/job";

function ApplyLink({ method, primary }: { method: ApplyMethod; primary: boolean }) {
  return (
    <a
      href={method.href}
      {...(method.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={buttonClass(primary ? "primary" : "secondary", primary ? "lg" : "md", "w-full")}
    >
      {primary ? "Apply Now" : method.label}
      {method.kind === "email" ? <MailIcon /> : <ExternalLinkIcon />}
    </a>
  );
}

const destination: Record<ApplyMethod["kind"], string> = {
  url: "Opens the company's application page in a new tab.",
  linkedin: "Opens the LinkedIn job post in a new tab.",
  naukri: "Opens the Naukri job post in a new tab.",
  email: "Opens your email app with the subject filled in.",
};

/** Apply Now button, alternative apply options and recruiter contact. */
export function ApplyPanel({ job }: { job: Job }) {
  const [primary, ...others] = getApplyMethods(job);
  const { recruiter, application } = job;
  const hasRecruiter = recruiter.name || recruiter.email || recruiter.phone;

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">How to apply</h2>
        {application.instructions && (
          <p className="mt-2 text-sm leading-6 text-slate-700">{application.instructions}</p>
        )}
      </div>

      {primary ? (
        <div className="space-y-2">
          <ApplyLink method={primary} primary />
          <p className="text-center text-xs text-slate-500">{destination[primary.kind]}</p>
        </div>
      ) : (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          There is no online application for this job. Contact the recruiter
          below to apply.
        </p>
      )}

      {others.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Other ways to apply</p>
          <div className="mt-2 space-y-2">
            {others.map((method) => (
              <ApplyLink key={method.kind} method={method} primary={false} />
            ))}
          </div>
        </div>
      )}

      {hasRecruiter && (
        <div className="border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recruiter contact</p>
          {recruiter.name && (
            <p className="mt-2 text-sm font-medium text-slate-900">
              {recruiter.name}
              {recruiter.designation && (
                <span className="font-normal text-slate-600"> · {recruiter.designation}</span>
              )}
            </p>
          )}
          <ul className="mt-2 space-y-2 text-sm">
            {recruiter.email && (
              <li>
                <a href={mailtoHref(job, recruiter.email)} className="flex items-center gap-2 break-all text-brand-700 hover:underline">
                  <MailIcon className="shrink-0" /> {recruiter.email}
                </a>
              </li>
            )}
            {recruiter.phone && (
              <li>
                <a href={`tel:${recruiter.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 text-brand-700 hover:underline">
                  <PhoneIcon className="shrink-0" /> {recruiter.phone}
                </a>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
