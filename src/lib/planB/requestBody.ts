import type { Activity } from "@/shared/activity";
import type { DisruptionType, LatLng } from "@/shared/common";
import type { PlanBRequest } from "@/shared/planBApi";

/** REQ-2.2: the free text is 1-300 characters. */
export const MAX_TEXT_LENGTH = 300;

export const EMPTY_TEXT_MESSAGE = "Choose a reason or describe what happened";
export const TOO_LONG_MESSAGE = `Please use at most ${MAX_TEXT_LENGTH} characters`;

/** A problem with the reason or the typed text, or null when they are fine. */
export function reasonProblem(
  type: DisruptionType,
  text: string,
): string | null {
  const trimmed = text.trim();
  if (trimmed.length > MAX_TEXT_LENGTH) return TOO_LONG_MESSAGE;
  if (type === "free_text" && trimmed.length === 0) return EMPTY_TEXT_MESSAGE;
  return null;
}

export type PlanBInput = {
  reason: { type: DisruptionType; text: string };
  location: LatLng;
  /** The device's date and time at the tap (limitation: follow-up F20). */
  now: { day: string; time: string };
  /** What the pop-up showed as "Next up"; sent so the display and the server agree. */
  affectedActivity?: Activity;
  /** Set for "Show other options": the newest request of this session. */
  refreshOfRequestId?: string;
};

export type BuiltRequest =
  { ok: true; request: PlanBRequest } | { ok: false; message: string };

/** The body of POST /trips/{token}/plan-b (REQ-2.1, 2.2, 2.5). */
export function buildPlanBRequest(input: PlanBInput): BuiltRequest {
  const problem = reasonProblem(input.reason.type, input.reason.text);
  if (problem) return { ok: false, message: problem };
  const text = input.reason.text.trim();
  const { affectedActivity: affected } = input;
  return {
    ok: true,
    request: {
      disruption: {
        type: input.reason.type,
        ...(text ? { text } : {}),
      },
      location: input.location,
      now: input.now,
      ...(affected
        ? {
            affectedActivity: {
              ...(affected.id ? { id: affected.id } : {}),
              day: affected.day,
              time: affected.time,
              name: affected.name,
            },
          }
        : {}),
      ...(input.refreshOfRequestId
        ? { refreshOfRequestId: input.refreshOfRequestId }
        : {}),
    },
  };
}
