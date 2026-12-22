import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import { getTripWeather } from "@/server/trips/getTripWeather";
import {
  getWeatherRequestSchema,
  getWeatherResponseSchema,
} from "@/shared/weatherApi";
import {
  failedRouteResponse,
  notFoundResponse,
  validationErrorResponse,
} from "../../../_lib/apiResponse";

/**
 * GET /api/v1/trips/{token}/weather?date=: hourly forecast and "Rain likely" flags for one day.
 * Unknown token or a date outside the trip: 404. A bad date: 400.
 * Owner token only for now: a share token gives 404 until the share task adds it (follow-up F19).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      const query = getWeatherRequestSchema.safeParse({
        date: new URL(request.url).searchParams.get("date") ?? undefined,
      });
      if (!query.success) return validationErrorResponse(query.error);
      const { token } = await params;
      const weather = await getTripWeather(token, query.data.date);
      if (!weather) return notFoundResponse();
      return Response.json(getWeatherResponseSchema.parse(weather));
    } catch (error) {
      return failedRouteResponse(
        "app/api/v1/trips/[token]/weather/route.ts",
        "GET",
        error,
      );
    }
  });
}
