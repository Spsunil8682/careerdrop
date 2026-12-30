import { CopyButton } from "@/features/jobs/components/copy-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { SocialPosts } from "@/lib/social";

const LABELS = [["linkedin", "LinkedIn"], ["x", "X (Twitter)"], ["whatsapp", "WhatsApp"], ["telegram", "Telegram"]] as const;

/** Ready-to-paste posts. Nothing is posted automatically. */
export function SocialPostsCard({ posts }: { posts: SocialPosts }) {
  return (
    <Card>
      <CardHeader><CardTitle>Share this job</CardTitle><CardDescription>Copy a ready-to-post message for LinkedIn, X, or WhatsApp. Telegram can post automatically (see above).</CardDescription></CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {LABELS.map(([key, label]) => (
          <div key={key} className="flex flex-col gap-2">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{label}</h3><CopyButton value={posts[key]} label="Copy" successMessage={`${label} post copied`} /></div>
            <pre className="max-h-64 flex-1 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap">{posts[key]}</pre>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
