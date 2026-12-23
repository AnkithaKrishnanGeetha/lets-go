import "server-only";

/**
 * The on/off flag for the Plan B route (CLAUDE.md §15.1). Off unless the server's PLAN_B_ENABLED is
 * exactly "true", so an unfinished Plan B can never be switched on by accident (a typo, "1", "TRUE").
 * It is read on every call, so tests and a redeploy with a changed variable take effect at once.
 */
export function isPlanBEnabled(): boolean {
  return process.env.PLAN_B_ENABLED === "true";
}
