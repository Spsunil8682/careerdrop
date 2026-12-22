import { handleApi } from "@/lib/api-handler";
import { publisherMeta } from "@/services/publisher-meta";

export function GET(request: Request) {
  return handleApi(request, { scope: "jobs:read" }, async () => ({ status: 200, body: await publisherMeta() }));
}
