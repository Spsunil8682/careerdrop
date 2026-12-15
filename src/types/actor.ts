/** Who performed an action. Recorded in the audit log. */
export type Actor =
  | { type: "ADMIN"; id: string; label: string }
  | { type: "API_KEY"; id: string; label: string }
  | { type: "SYSTEM"; id?: undefined; label: string };

export const SYSTEM_ACTOR: Actor = { type: "SYSTEM", label: "system" };
