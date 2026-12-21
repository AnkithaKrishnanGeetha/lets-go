/**
 * Where a save is: nothing running (idle), one running (saving), or finished well (saved).
 * After "saved" the screen is on its way to another page, so no second save may start (a second
 * tap would create a duplicate trip). Only a failed save goes back to "idle".
 */
export type SavePhase = "idle" | "saving" | "saved";

/** Whether a tap on Save may start a save. Kept pure so the rule can be tested without a screen. */
export function mayStartSave(phase: SavePhase): boolean {
  return phase === "idle";
}

/** The phase after a save ends: "saved" on success, back to "idle" when it failed. */
export function phaseAfterSave(succeeded: boolean): SavePhase {
  return succeeded ? "saved" : "idle";
}
