import { searchDestinations } from "@/server/providers/places";
import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import {
  DESTINATION_RESULTS_MAX,
  searchPlacesRequestSchema,
  searchPlacesResponseSchema,
} from "@/shared/placesApi";
import {
  failedRouteResponse,
  validationErrorResponse,
} from "../../_lib/apiResponse";

/**
 * GET /api/v1/places/search?q=: place suggestions for the destination and activity place fields.
 * The browser never talks to Google; this route does, with the text and nothing else.
 */
export async function GET(request: Request): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      const { searchParams } = new URL(request.url);
      const parsed = searchPlacesRequestSchema.safeParse({
        q: searchParams.get("q") ?? "",
      });
      if (!parsed.success) return validationErrorResponse(parsed.error);

      const found = await searchDestinations(parsed.data.q);
      const places = found.slice(0, DESTINATION_RESULTS_MAX);
      return Response.json(searchPlacesResponseSchema.parse({ places }));
    } catch (error) {
      return failedRouteResponse(
        "app/api/v1/places/search/route.ts",
        "GET",
        error,
      );
    }
  });
}
