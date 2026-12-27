import { z } from "zod";
import { activitySchema } from "./activity";
import { isoDateSchema, latLngSchema, localTimeSchema } from "./common";
import { optionSchema } from "./option";
import { disruptionSchema } from "./situation";

/** "Show other options" can be used 3 times; the 4th is refused (REQ-2.5). */
export const MAX_REFRESHES = 3;

/**
 * POST /api/v1/trips/{ownerToken}/plan-b (REQ-2.1, 2.2, 2.5).
 * The group and the transport come from the saved trip, never from the caller.
 */
export const planBRequestSchema = z.strictObject({
  disruption: disruptionSchema,
  /** The device location, or the place the traveller picked, or the trip destination. */
  location: latLngSchema,
  /** The device's date and time (follow-up F20: not the destination's time zone). */
  now: z.strictObject({ day: isoDateSchema, time: localTimeSchema }),
  /**
   * The activity to replace, as the daily view shows it (day, time, name). It must be an activity
   * of the trip on today's date. Absent: the server takes the next upcoming activity today, if any.
   * On a refresh ("Show other options") it works the same way until the traveller has chosen an
   * option; after a choice it is ignored, because the server then keeps that activity by ID (the
   * choice renamed it, so the caller's copy would no longer match).
   */
  // With the activity's `id` the server finds exactly that activity, also when two share a name
  // and time (B-31); without it, day, time and name are matched as before.
  affectedActivity: activitySchema
    .pick({ id: true, day: true, time: true, name: true })
    .optional(),
  /** Set when this is "Show other options": the request whose options were shown last. */
  refreshOfRequestId: z.uuid().optional(),
});
export type PlanBRequest = z.infer<typeof planBRequestSchema>;

/** The day (and time) of a trip activity at the same place as an option (REQ-2.3 "Already planned"). */
export const alreadyPlannedSchema = z.strictObject({
  day: isoDateSchema,
  time: localTimeSchema.optional(),
});
export type AlreadyPlanned = z.infer<typeof alreadyPlannedSchema>;

export const planBOptionSchema = optionSchema.extend({
  alreadyPlanned: alreadyPlannedSchema.optional(),
});
export type PlanBOption = z.infer<typeof planBOptionSchema>;

/** The new request's ID (used to accept an option or to refresh) and 0-3 checked options. */
export const planBResponseSchema = z.strictObject({
  requestId: z.uuid(),
  /**
   * The activity these options would replace, with its id, or null: a choice is then added to
   * today's plan. The screen shows exactly this ("Instead of: …" / "Ideas for now") and sends its
   * id back when confirming (REQ-2.6, decision log #46).
   */
  affectedActivity: activitySchema.nullable(),
  options: z.array(planBOptionSchema).max(3),
  /** How many times "Show other options" was used in this session (0-3). */
  refreshCount: z.number().int().min(0).max(MAX_REFRESHES),
});
export type PlanBResponse = z.infer<typeof planBResponseSchema>;

/**
 * POST /api/v1/plan-b/{requestId}/accept (REQ-2.6). The owner token goes in the
 * `Authorization: Bearer` header, never in the URL. The option itself is read from what the server
 * saved for that request, never from the caller. `now` is the device's date and time (F20): the
 * new activity gets this day and time.
 */
export const acceptPlanBRequestSchema = z.strictObject({
  optionId: z.uuid(),
  now: z.strictObject({ day: isoDateSchema, time: localTimeSchema }),
  /**
   * What the confirmation showed it would replace (id, day, time, name, place): the set's
   * `affectedActivity`, or, after a choice in this session, that Plan B activity. Null: it showed
   * "added to today's plan". The server saves only when its target is still exactly this (an edit
   * keeps ids, so the content is compared too) and still on today's plan (REQ-2.6, decision #46).
   */
  affectedActivity: activitySchema
    .pick({ id: true, day: true, time: true, name: true, place: true })
    .required({ id: true })
    .nullable(),
});
export type AcceptPlanBRequest = z.infer<typeof acceptPlanBRequestSchema>;

/** The activity the plan now holds for the accepted option (marked Plan B). */
export const acceptPlanBResponseSchema = z.strictObject({
  activity: activitySchema,
});
export type AcceptPlanBResponse = z.infer<typeof acceptPlanBResponseSchema>;
