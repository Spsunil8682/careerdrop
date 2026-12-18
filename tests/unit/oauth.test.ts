import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  hashSecret, isAllowedRedirectUri, isOAuthRouteAllowed, isValidCodeChallenge, newSecret, parseScopes, safeLoginNext, verifyPkce,
} from "@/lib/oauth";

const verifier = "a".repeat(43);
const challenge = createHash("sha256").update(verifier).digest("base64url");

describe("PKCE (S256)", () => {
  it("accepts the matching verifier only", () => {
    expect(verifyPkce(verifier, challenge)).toBe(true);
    expect(verifyPkce("b".repeat(43), challenge)).toBe(false);
  });
  it("rejects malformed verifiers and the plain method's shortcut", () => {
    expect(verifyPkce("short", challenge)).toBe(false);
    expect(verifyPkce(challenge, challenge)).toBe(false); // sending the challenge as the verifier
    expect(verifyPkce(`${verifier}!`, challenge)).toBe(false);
  });
  it("validates challenge shape", () => {
    expect(isValidCodeChallenge(challenge)).toBe(true);
    expect(isValidCodeChallenge("tooshort")).toBe(false);
  });
});

describe("redirect URI allowlist", () => {
  it.each([
    "https://chatgpt.com/connector_platform_oauth_redirect",
    "https://chatgpt.com/connector/oauth/abc123_-XY",
  ])("allows %s", (u) => expect(isAllowedRedirectUri(u)).toBe(true));

  it.each([
    "http://chatgpt.com/connector_platform_oauth_redirect",
    "https://evil.example/connector_platform_oauth_redirect",
    "https://chatgpt.com.evil.example/connector_platform_oauth_redirect",
    "https://chatgpt.com@evil.example/connector_platform_oauth_redirect",
    "https://chatgpt.com:8443/connector_platform_oauth_redirect",
    "https://chatgpt.com/connector_platform_oauth_redirect?next=https://evil.example",
    "https://chatgpt.com/connector_platform_oauth_redirect#x",
    "https://chatgpt.com/connector/oauth/",
    "https://chatgpt.com/connector/oauth/a/b",
    "https://chatgpt.com/anything-else",
    "javascript:alert(1)",
    "not a url",
  ])("rejects %s", (u) => expect(isAllowedRedirectUri(u)).toBe(false));
});

describe("what an OAuth connection may call", () => {
  it("allows only the four endpoints behind the MCP tools", () => {
    expect(isOAuthRouteAllowed("GET", "/api/v1/meta")).toBe(true);
    expect(isOAuthRouteAllowed("POST", "/api/v1/jobs/check-duplicate")).toBe(true);
    expect(isOAuthRouteAllowed("POST", "/api/v1/jobs")).toBe(true);
    expect(isOAuthRouteAllowed("POST", "/api/v1/interviews")).toBe(true);
    expect(isOAuthRouteAllowed("POST", "/api/v1/jobs/")).toBe(true);
  });
  it("blocks everything else, including publish, expire, update, bulk and listing", () => {
    for (const [m, p] of [
      ["POST", "/api/v1/jobs/abc/publish"], ["POST", "/api/v1/jobs/abc/expire"], ["PATCH", "/api/v1/jobs/abc"],
      ["GET", "/api/v1/jobs/abc"], ["POST", "/api/v1/jobs/bulk"], ["GET", "/api/v1/jobs"], ["POST", "/api/v1/meta"],
    ]) expect(isOAuthRouteAllowed(m, p)).toBe(false);
  });
});

describe("scopes", () => {
  it("defaults to read and write and never grants publish or expire", () => {
    expect(parseScopes(undefined)).toEqual(["jobs:read", "jobs:write"]);
    expect(parseScopes("jobs:read")).toEqual(["jobs:read"]);
    expect(parseScopes("jobs:read jobs:publish")).toBeNull();
    expect(parseScopes("jobs:expire")).toBeNull();
  });
});

describe("login redirect after sign-in", () => {
  it("only returns to the consent screen", () => {
    expect(safeLoginNext("/oauth/authorize?client_id=x&state=y")).toBe("/oauth/authorize?client_id=x&state=y");
    expect(safeLoginNext("https://evil.example")).toBeNull();
    expect(safeLoginNext("//evil.example")).toBeNull();
    expect(safeLoginNext("/admin")).toBeNull();
    expect(safeLoginNext("/oauth/authorize?redirect_uri=https://evil.example")).toBeNull();
    expect(safeLoginNext(null)).toBeNull();
  });
});

describe("secrets", () => {
  it("are random, prefixed and stored only as hashes", () => {
    const a = newSecret("cd_oat_");
    expect(a.value).toMatch(/^cd_oat_[A-Za-z0-9_-]{43}$/);
    expect(a.hash).toBe(hashSecret(a.value));
    expect(newSecret("cd_oat_").value).not.toBe(a.value);
  });
});
