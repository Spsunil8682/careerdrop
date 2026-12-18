import { revalidatePath } from "next/cache";
import { handleApi } from "@/lib/api-handler";
import { db } from "@/lib/db";
import { apiInterviewSchema } from "@/validators/interview";

export function POST(request: Request) {
  return handleApi(request, { scope: "jobs:write", idempotent: true }, async ({ body }) => {
    const data = await db.interview.create({
      data: apiInterviewSchema.parse(body),
      select: { id: true, status: true },
    });
    revalidatePath("/admin/interviews");
    return { status: 201, body: { data } };
  });
}
