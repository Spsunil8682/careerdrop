import { describe, expect, it } from "vitest";
import { extractApiKey, generateApiKey, hashApiKey, isApiScope } from "@/lib/api-keys";

describe("API keys", () => {
  it("generates long, unique, prefixed keys and only stores a hash", () => {
    const a = generateApiKey();
    const b = generateApiKey();
    expect(a.key).toMatch(/^cd_live_[A-Za-z0-9_-]{43}$/);
    expect(a.key).not.toBe(b.key);
    expect(a.hash).toBe(hashApiKey(a.key));
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.key.startsWith(a.prefix)).toBe(true);
    expect(a.hash).not.toContain(a.key);
  });
  it("reads the key from Authorization or X-API-Key", () => {
    expect(extractApiKey(new Headers({ authorization: "Bearer abc123" }))).toBe("abc123");
    expect(extractApiKey(new Headers({ authorization: "bearer abc123" }))).toBe("abc123");
    expect(extractApiKey(new Headers({ "x-api-key": " abc " }))).toBe("abc");
    expect(extractApiKey(new Headers({ authorization: "Basic abc" }))).toBeNull();
    expect(extractApiKey(new Headers())).toBeNull();
  });
  it("recognises scopes", () => {
    expect(isApiScope("jobs:publish")).toBe(true);
    expect(isApiScope("jobs:delete")).toBe(false);
  });
});
