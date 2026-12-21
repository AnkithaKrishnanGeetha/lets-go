import { wholeNumber } from "./toTripCandidate";

/** The age typed in the "Age" box before "Add child": a whole number from 0 to 17, or null. */
export function readChildAge(text: string): string | null {
  const age = wholeNumber(text);
  if (age === null || age > 17) return null;
  return String(age);
}

export const pendingAgeMessage = "Tap Add child to add this age";

/** A message when text sits in the Age box that was never added with "Add child", else null. */
export function pendingAgeError(text: string): string | null {
  return text.trim() === "" ? null : pendingAgeMessage;
}
