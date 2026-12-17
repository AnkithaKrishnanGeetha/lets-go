import "server-only";
import type { DisruptionType } from "@/shared/common";
import type { CheckResult } from "@/shared/option";
import { maxTravelMinutes } from "./disruptionRules";

/** Travel time is within the disruption's limit (REQ-2.4, check 2). Exactly at the limit passes. */
export function checkReachable(
  travelMinutes: number,
  disruptionType: DisruptionType,
): CheckResult {
  return travelMinutes <= maxTravelMinutes[disruptionType]
    ? "passed"
    : "failed";
}
