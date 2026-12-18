import { Container } from "@/components/ui/container";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Container className="max-w-3xl space-y-6 py-10 wrap-anywhere">{children}</Container>;
}
