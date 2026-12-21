const MAX_ADULTS = 10;

/**
 * The adults box is a − / + stepper that starts empty. The first + sets 1, the range is 1–10, and
 * − stops at 1 (the box only goes back to empty if the user never touched it).
 */
export function stepAdults(current: string, direction: 1 | -1): string {
  const value = Number(current);
  const now = current.trim() !== "" && Number.isInteger(value) ? value : 0;
  const next = Math.min(MAX_ADULTS, Math.max(1, now + direction));
  // "−" on an empty box does nothing.
  if (now === 0 && direction === -1) return current;
  return String(next);
}
