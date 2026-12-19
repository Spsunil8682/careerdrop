import { beacon } from "@/validators/events";
import { trackEvent } from "@/services/events";

export async function POST(request: Request) {
  const h = request.headers;
  if (
    h.get("origin") !== new URL(request.url).origin ||
    !h.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  let raw = "";
  let bytes = 0;
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 1024) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    raw += decoder.decode(value);
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = beacon.safeParse(data);
  if (!parsed.success) return new Response(null, { status: 400 });
  try {
    const result = await trackEvent(h, parsed.data);
    if (result === "limited") return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
  } catch {
    console.warn("Analytics unavailable");
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
