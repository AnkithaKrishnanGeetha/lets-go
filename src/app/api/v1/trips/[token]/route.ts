import { getTripByOwnerToken } from "@/server/trips/getTripByOwnerToken";
import { updateTrip } from "@/server/trips/updateTrip";
import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import {
  getTripResponseSchema,
  updateTripQuerySchema,
  updateTripRequestSchema,
} from "@/shared/tripApi";
import {
  failedRouteResponse,
  issuesResponse,
  notFoundResponse,
  readJsonBody,
  validationErrorResponse,
} from "../../_lib/apiResponse";

const MAX_BODY_BYTES = 100 * 1024;

/** GET /api/v1/trips/{token}: the trip for an owner token. Wrong or unknown token: 404. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      const { token } = await params;
      const trip = await getTripByOwnerToken(token);
      if (!trip) return notFoundResponse();
      return Response.json(getTripResponseSchema.parse(trip));
    } catch (error) {
      return failedRouteResponse(
        "app/api/v1/trips/[token]/route.ts",
        "GET",
        error,
      );
    }
  });
}

/**
 * PATCH /api/v1/trips/{token}?today=YYYY-MM-DD: save an edited trip (REQ-1.6). The body is the
 * whole trip. Answers the trip as saved (like GET). Bad body or a change to past days: 400 with
 * one message per field. Wrong or unknown token (also a share token): 404.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      const query = updateTripQuerySchema.safeParse({
        today: new URL(request.url).searchParams.get("today") ?? undefined,
      });
      if (!query.success) return validationErrorResponse(query.error);

      const body = await readJsonBody(request, MAX_BODY_BYTES);
      if (!body.ok) return body.response;
      const parsed = updateTripRequestSchema.safeParse(body.json);
      if (!parsed.success) return validationErrorResponse(parsed.error);

      const { token } = await params;
      const result = await updateTrip(token, parsed.data, query.data.today);
      if (result.kind === "not_found") return notFoundResponse();
      if (result.kind === "refused") return issuesResponse(result.issues);
      return Response.json(getTripResponseSchema.parse(result.response));
    } catch (error) {
      return failedRouteResponse(
        "app/api/v1/trips/[token]/route.ts",
        "PATCH",
        error,
      );
    }
  });
}
