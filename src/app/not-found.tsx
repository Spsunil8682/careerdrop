import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function NotFound() {
  return (
    <Container className="flex flex-col items-center py-24 text-center">
      <p className="text-sm font-semibold text-brand-ink">404</p>
      <h1 className="mt-2 text-3xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-2 max-w-md text-muted-foreground">The job may have been removed or the link may be wrong. Try the latest jobs instead.</p>
      <div className="mt-6 flex gap-2">
        <Link href="/jobs" className={buttonVariants()}>Browse jobs</Link>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>Go home</Link>
      </div>
    </Container>
  );
}
