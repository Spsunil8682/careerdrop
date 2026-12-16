"use server";

import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin-guard";
import { clientRedirect, checkAuthorizeRequest, issueAuthorizationCode } from "@/services/oauth.service";

const FIELDS = ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "scope", "resource"] as const;

/**
 * The admin's decision. Nothing posted by the form is trusted: the admin session and the whole
 * authorization request are checked again here before a code is issued.
 */
export async function decideAction(form: FormData): Promise<void> {
  const params: Record<string, string | undefined> = {};
  for (const f of FIELDS) {
    const v = form.get(f);
    if (typeof v === "string") params[f] = v;
  }
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");

  const check = await checkAuthorizeRequest(params);
  if (!check.ok) {
    if ("fatal" in check) throw new Error("Invalid authorization request.");
    redirect(clientRedirect(check.redirectUri, { error: check.error, error_description: check.description, state: check.state }));
  }
  const { request } = check;
  if (form.get("decision") !== "allow")
    redirect(clientRedirect(request.redirectUri, { error: "access_denied", error_description: "The administrator declined the request.", state: request.state }));

  const code = await issueAuthorizationCode(request, admin.id);
  redirect(clientRedirect(request.redirectUri, { code, state: request.state }));
}
