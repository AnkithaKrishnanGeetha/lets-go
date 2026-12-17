import "server-only";
import type { DisruptionType } from "@/shared/common";

/** Maximum travel time per disruption, in minutes (REQ-2.3 disruption rules). */
export const maxTravelMinutes: Record<DisruptionType, number> = {
  rain: 30,
  tired: 15,
  sick: 15,
  bored: 30,
  traffic: 20,
  free_text: 30,
};
