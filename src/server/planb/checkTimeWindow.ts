import "server-only";
import type { CheckResult } from "@/shared/option";
import { toMinutes } from "./time";

/** Arrival is strictly before the deadline (REQ-2.4, check 4). */
export function checkTimeWindow(
  arrivalMinutes: number,
  deadline: string,
): CheckResult {
  return arrivalMinutes < toMinutes(deadline) ? "passed" : "failed";
}
