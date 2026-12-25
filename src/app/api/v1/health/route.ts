import { checkHealth } from "@/server/health/checkHealth";
import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import { healthResponseSchema } from "@/shared/healthApi";
import { failedRouteResponse } from "../_lib/apiResponse";

/**
 * GET /api/v1/health (REQ-5.1): 200 when the app and its database answer, 503 otherwise.
 * Public, no token and no rate limit; the body holds only the status (no trip data, no error details).
 * Called once a day by .github/workflows/uptime.yml.
 */
export async function GET(): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      const result = healthResponseSchema.parse(await checkHealth());
      return Response.json(result, {
        status: result.status === "ok" ? 200 : 503,
      });
    } catch (error) {
      // checkHealth never throws today; this keeps an unexpected failure logged like every other route.
      return failedRouteResponse("app/api/v1/health/route.ts", "GET", error);
    }
  });
}
