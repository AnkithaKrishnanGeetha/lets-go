import "server-only";
import { rowToTrip } from "@/server/db/rowToTrip";
import { traced } from "@/server/logging/traced";
import { editTripByOwnerToken } from "@/server/tokens/findTripByOwnerToken";
import type { GetTripResponse, UpdateTripRequest } from "@/shared/tripApi";
import { checkEditLimits } from "./checkEditLimits";
import { computeDeleteAfter } from "./computeDeleteAfter";
import { getTripByOwnerToken } from "./getTripByOwnerToken";
import { planActivityChanges } from "./planActivityChanges";
import { activityToRow, tripColumns } from "./tripToRows";

export type UpdateTripResult =
  | { kind: "saved"; response: GetTripResponse }
  | { kind: "refused"; issues: { path: string; message: string }[] }
  | { kind: "not_found" };

/**
 * Saves an edited trip (REQ-1.6), already checked by the route with updateTripRequestSchema.
 * Inside one locked transaction: the past-days rule (checkEditLimits) against the trip as stored
 * now, then the activities by ID (planActivityChanges) and the trip's columns, with the deletion
 * date worked out again from the new end date (REQ-4.4). Answers the trip as saved, like GET.
 * Nothing about the trip is logged.
 */
export const updateTrip = traced(
  "trips/updateTrip.ts",
  "updateTrip",
  async (
    ownerToken: string,
    incoming: UpdateTripRequest,
    today: string,
  ): Promise<UpdateTripResult> => {
    const result = await editTripByOwnerToken(ownerToken, (stored) => {
      const storedTrip = rowToTrip(stored.trip, stored.activities);
      // REQ-1.6 edits destination, dates, group, transport and activities only. The deletion
      // switch belongs to Settings (REQ-4.4) and the accommodation has no field yet (F10), so an
      // edit keeps what is stored: a missing switch must never quietly turn deletion off.
      const edited = {
        ...incoming,
        accommodation: storedTrip.accommodation,
        autoDeleteAfterTrip: storedTrip.autoDeleteAfterTrip,
      };
      const limits = checkEditLimits(storedTrip, edited, today);
      if (!limits.ok) return { kind: "refuse", reason: limits.issues };

      const changes = planActivityChanges(
        stored.activities.map((row) => row.id),
        edited.activities,
      );
      const deleteAfter = computeDeleteAfter(
        edited.endDate,
        edited.autoDeleteAfterTrip,
      );
      return {
        kind: "apply",
        plan: {
          columns: tripColumns(edited, deleteAfter),
          update: changes.update.map(({ id, activity }) => ({
            id,
            row: activityToRow(activity),
          })),
          insert: changes.insert.map(activityToRow),
          deleteIds: changes.deleteIds,
        },
      };
    });

    if (result === null) return { kind: "not_found" };
    if (result.kind === "refused") {
      return { kind: "refused", issues: result.reason };
    }
    // Read back like GET, so the answer has the new activity ids and the share token.
    const response = await getTripByOwnerToken(ownerToken);
    return response ? { kind: "saved", response } : { kind: "not_found" };
  },
);
