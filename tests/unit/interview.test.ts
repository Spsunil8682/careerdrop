import { expect, it } from "vitest";
import { parseExperience } from "@/validators/interview";

it("allows an empty first round or an experience without a round name", () => {
  const form = new FormData();
  form.set("companyName", "Example");
  form.set("role", "Developer");
  form.set("total", "3");
  form.set("round", " ");
  form.set("experience", "");
  expect(parseExperience(form).data?.rounds).toEqual([]);
  form.set("experience", "We discussed testing.");
  expect(parseExperience(form).data?.rounds).toEqual([{ name: "", experience: "We discussed testing." }]);
  form.delete("total");
  expect(parseExperience(form).success).toBe(false);
});
