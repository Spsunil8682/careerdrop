import { ExperienceForm } from "@/features/interviews/forms";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Share an interview experience",
  description: "Share your interview rounds, questions and results on CareerDrop to help other candidates prepare. Each submission is reviewed before publication.",
  path: "/interviews/submit",
});
export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-bold">Share your interview experience</h1>
      <p className="text-muted-foreground">An admin reviews every experience before publication.</p>
      <div className="rounded-xl border bg-card p-4 text-sm sm:p-6">
        <ExperienceForm />
      </div>
    </>
  );
}
