import { Container } from "@/components/ui/container";
import { Breadcrumbs, PageHeader } from "@/components/ui/page-header";

export function ProsePage({ title, description, path, children, updated }: { title: string; description?: string; path: string; children: React.ReactNode; updated?: string }) {
  return (
    <Container className="max-w-3xl space-y-8 py-10">
      <PageHeader title={title} description={description}><Breadcrumbs items={[{ name: title, href: path }]} /></PageHeader>
      <div className="space-y-4 text-[15px] leading-relaxed text-foreground/90 [&_a]:text-brand-ink [&_a]:underline [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
      {updated && <p className="text-xs text-muted-foreground">Last updated: {updated}</p>}
    </Container>
  );
}
