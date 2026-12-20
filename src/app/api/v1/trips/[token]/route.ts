import { getTripByOwnerToken } from "@/server/trips/getTripByOwnerToken";
import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import { getTripResponseSchema } from "@/shared/tripApi";
import { failedRouteResponse, notFoundResponse } from "../../_lib/apiResponse";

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
