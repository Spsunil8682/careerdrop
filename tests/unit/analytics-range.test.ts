import { describe, expect, it } from "vitest";
import { parseRange, startOfDay } from "@/services/analytics.service";

describe("startOfDay", () => {
  it("returns midnight in the site timezone (IST is UTC+5:30)", () => {
    expect(startOfDay("2026-12-15").toISOString()).toBe("2026-12-14T18:30:00.000Z");
    expect(startOfDay("2026-12-15", "UTC").toISOString()).toBe("2026-12-15T00:00:00.000Z");
  });
});

describe("parseRange", () => {
  const now = new Date("2026-12-15T10:00:00Z"); // 15:30 IST on 15 Dec

  it("defaults to the last 30 days including today", () => {
    const r = parseRange({}, now);
    expect(r.days).toHaveLength(30);
    expect(r.days.at(-1)).toBe("2026-12-15");
    expect(r.days[0]).toBe("2026-11-16");
    expect(r.preset).toBe("30d");
    expect(r.to.toISOString()).toBe("2026-12-15T18:30:00.000Z");
  });
  it("supports presets", () => expect(parseRange({ range: "7d" }, now).days).toHaveLength(7));
  it("supports custom inclusive ranges", () => {
    const r = parseRange({ from: "2026-12-01", to: "2026-12-03" }, now);
    expect(r.days).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(r.preset).toBeNull();
  });
  it("clamps future end dates and ignores invalid input", () => {
    expect(parseRange({ from: "2026-12-14", to: "2027-01-31" }, now).days.at(-1)).toBe("2026-12-15");
    expect(parseRange({ from: "nope", to: "2026-12-03" }, now).preset).toBe("30d");
    expect(parseRange({ from: "2026-12-10", to: "2026-12-01" }, now).preset).toBe("30d");
  });
  it("caps very long ranges", () => expect(parseRange({ from: "2000-01-01", to: "2026-12-15" }, now).days.length).toBeLessThanOrEqual(366));
});
