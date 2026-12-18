import { ExperienceForm } from "@/features/interviews/forms";
export const metadata = { title: "Share an interview experience" };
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
