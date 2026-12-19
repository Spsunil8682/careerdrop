"use client";
import { useState, useRef, type ReactNode } from "react";
import { trackEvent } from "@/lib/track-client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Experience } from "@/validators/interview";
import { submitExperience, moderate, interact } from "./actions";

function Form({
  run,
  children,
  success,
}: {
  run: (data: FormData) => Promise<string | null>;
  children: ReactNode;
  success?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
        if (
          data.get("action") === "delete" &&
          !confirm("Permanently delete this experience and its discussion?")
        )
          return;
        setBusy(true);
        try {
          const error = await run(data);
          if (error) toast.error(error);
          else {
            if (success) success();
            else form.reset();
          }
        } catch {
          toast.error("Could not save. Refresh the page and try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-4 disabled:opacity-60">
        {children}
      </fieldset>
    </form>
  );
}

export function ExperienceForm({ initial }: { initial?: Experience & { id: string } }) {
  const [anonymous, setAnonymous] = useState(initial?.anonymous ?? false);
  const [sent, setSent] = useState(false);
  const [rounds, setRounds] = useState(() =>
    (initial?.rounds.length ? initial.rounds : [{ name: "", experience: "" }]).map((r, key) => ({
      ...r,
      key,
    })),
  );
  const counter = useRef(rounds.length);
  if (sent)
    return (
      <p role="status" className="rounded-xl bg-brand-soft p-5 text-brand-ink">
        Thanks for sharing! Your experience is pending admin approval.
      </p>
    );
  return (
    <Form
      run={initial ? moderate.bind(null, initial.id) : submitExperience}
      success={() => (initial ? toast.success("Updated") : setSent(true))}
    >
      <label className="block">
        Company name *
        <Input required name="companyName" defaultValue={initial?.companyName} maxLength={120} />
      </label>
      <label className="block">
        Job role *<Input required name="role" defaultValue={initial?.role} maxLength={120} />
      </label>
      <label className="block">
        Total number of interview rounds *
        <Input required type="number" min={1} max={50} name="total" defaultValue={initial?.total} />
      </label>
      <h2 className="text-lg font-semibold">Interview Rounds</h2>
      <p className="text-muted-foreground">Share only the rounds you want to describe.</p>
      {rounds.map((r, i) => (
        <section key={r.key} className="space-y-3 rounded-xl border bg-muted/20 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">
              Round {i + 1}
              {i === 0 && " (optional)"}
            </h3>
            {i > 0 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setRounds(rounds.filter((row) => row.key !== r.key))}
              >
                Remove
              </Button>
            )}
          </div>
          <label className="block">
            Round name{i > 0 && " *"}
            <Input required={i > 0} name="round" defaultValue={r.name} maxLength={100} />
          </label>
          <label className="block">
            Interview experience and questions asked{i > 0 && " *"}
            <Textarea
              required={i > 0}
              className="min-h-32"
              name="experience"
              defaultValue={r.experience}
              maxLength={6000}
            />
          </label>
        </section>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={rounds.length >= 50}
        onClick={() => setRounds([...rounds, { key: counter.current++, name: "", experience: "" }])}
      >
        Add Another Round
      </Button>
      <label className="block">
        Interview result (optional)
        <Input name="result" maxLength={120} defaultValue={initial?.result ?? ""} />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="anonymous"
          checked={anonymous}
          disabled={initial?.anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
        />
        Post anonymously
      </label>
      {anonymous ? (
        <p className="text-muted-foreground">Leave identifying details out of your answers.</p>
      ) : (
        <>
          <label className="block">
            Your name (optional)
            <Input name="author" maxLength={80} defaultValue={initial?.author ?? ""} />
          </label>
          <label className="block">
            LinkedIn profile URL (optional)
            <Input
              type="url"
              name="linkedin"
              maxLength={300}
              placeholder="https://www.linkedin.com/in/…"
              defaultValue={initial?.linkedin ?? ""}
            />
          </label>
        </>
      )}
      {initial ? (
        <div className="flex flex-wrap gap-2">
          {["save", "approve", "reject", "delete"].map((action) => (
            <Button
              key={action}
              className="capitalize"
              variant={action === "approve" ? "default" : action === "delete" ? "destructive" : "outline"}
              type="submit"
              name="action"
              value={action}
              formNoValidate={["reject", "delete"].includes(action)}
            >
              {action}
            </Button>
          ))}
        </div>
      ) : (
        <Button type="submit">Submit Experience</Button>
      )}
    </Form>
  );
}

export function Reactions({ id, count }: { id: string; count: number }) {
  const [liked, setLiked] = useState(false);
  return (
    <Form run={interact.bind(null, id)} success={() => setLiked(true)}>
      <div className="flex gap-3">
        <input type="hidden" name="action" value="like" />
        <Button type="submit" disabled={liked}>
          {liked ? "Liked" : "Like"} · {count}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            const url = location.origin + location.pathname;
            try {
              if (navigator.share) await navigator.share({ url });
              else {
                await navigator.clipboard.writeText(url);
                toast.success("Link copied");
              }
              trackEvent({ kind: "interview_share", interviewId: id });
            } catch (error) {
              if (!(error instanceof Error && error.name === "AbortError")) prompt("Copy this link", url);
            }
          }}
        >
          Share
        </Button>
      </div>
    </Form>
  );
}
export function CommentForm({ id, parentId }: { id: string; parentId?: string }) {
  return (
    <Form run={interact.bind(null, id)}>
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <Textarea
        name="body"
        aria-label={parentId ? "Reply" : "Comment"}
        placeholder={parentId ? "Write a reply" : "Add a comment"}
        required
        maxLength={1500}
      />
      <Button type="submit">{parentId ? "Post reply" : "Post comment"}</Button>
    </Form>
  );
}
export function RemoveComment({ id, commentId }: { id: string; commentId: string }) {
  return (
    <Form run={moderate.bind(null, id)}>
      <input type="hidden" name="commentId" value={commentId} />
      <Button variant="destructive" name="action" value="removeComment" type="submit">
        Remove with replies
      </Button>
    </Form>
  );
}
