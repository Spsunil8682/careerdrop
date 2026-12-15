"use client";

import { CheckCircle2Icon } from "lucide-react";
import { useActionState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_REASONS, REPORT_REASON_LABELS } from "@/config/options";
import { reportJobAction, type ReportState } from "@/app/(site)/report-job/actions";

const initial: ReportState = { status: "idle" };

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="text-sm text-destructive">{message}</p> : null;
}

export function ReportForm({ defaultRef }: { defaultRef: string }) {
  const [state, action, pending] = useActionState(reportJobAction, initial);
  if (state.status === "success") {
    return (
      <Alert>
        <CheckCircle2Icon />
        <AlertTitle>Thanks, we&apos;ve got your report</AlertTitle>
        <AlertDescription>Our team reviews every report. If the job is expired or suspicious, we&apos;ll take it down.</AlertDescription>
      </Alert>
    );
  }
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.status === "error" && state.message && <Alert variant="destructive"><AlertDescription>{state.message}</AlertDescription></Alert>}
      <div className="space-y-1.5">
        <Label htmlFor="jobRef">Link to the job on CareerDrop</Label>
        <Input id="jobRef" name="jobRef" defaultValue={defaultRef} placeholder="https://careerdrop.example/jobs/..." required aria-invalid={Boolean(err.jobRef)} aria-describedby="jobRef-err" />
        <FieldError id="jobRef-err" message={err.jobRef} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="reason">What&apos;s wrong?</Label>
        <NativeSelect id="reason" name="reason" required defaultValue="" aria-invalid={Boolean(err.reason)} aria-describedby="reason-err">
          <option value="" disabled>Choose a reason</option>
          {REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_LABELS[r]}</option>)}
        </NativeSelect>
        <FieldError id="reason-err" message={err.reason} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="details">Details <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Textarea id="details" name="details" rows={4} maxLength={1000} placeholder="Tell us what you noticed" aria-describedby="details-err" />
        <FieldError id="details-err" message={err.details} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="reporterEmail">Your email <span className="font-normal text-muted-foreground">(optional, only if you want a reply)</span></Label>
        <Input id="reporterEmail" name="reporterEmail" type="email" autoComplete="email" aria-invalid={Boolean(err.reporterEmail)} aria-describedby="email-err" />
        <FieldError id="email-err" message={err.reporterEmail} />
      </div>
      {/* Honeypot for bots. Hidden from people and assistive tech. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Sending…" : "Send report"}</Button>
    </form>
  );
}
