import { createTrip } from "@/server/trips/createTrip";
import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import {
  createTripRequestSchema,
  createTripResponseSchema,
} from "@/shared/tripApi";
import {
  failedRouteResponse,
  readJsonBody,
  validationErrorResponse,
} from "../_lib/apiResponse";

const MAX_BODY_BYTES = 100 * 1024;

/** POST /api/v1/trips: save a trip, return the owner and share tokens (shown once). */
export async function POST(request: Request): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      const body = await readJsonBody(request, MAX_BODY_BYTES);
      if (!body.ok) return body.response;

      const parsed = createTripRequestSchema.safeParse(body.json);
      if (!parsed.success) return validationErrorResponse(parsed.error);

      const tokens = await createTrip(parsed.data);
      return Response.json(createTripResponseSchema.parse(tokens), {
        status: 201,
      });
    } catch (error) {
      // Logged with file and function only; nothing from the error goes to the caller.
      return failedRouteResponse("app/api/v1/trips/route.ts", "POST", error);
    }
  });
}
