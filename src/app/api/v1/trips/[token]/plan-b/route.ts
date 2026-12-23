import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import { isPlanBEnabled } from "@/server/planb/planBEnabled";
import { requestPlanB } from "@/server/planb/requestPlanB";
import { planBRequestSchema, planBResponseSchema } from "@/shared/planBApi";
import {
  errorResponse,
  failedRouteResponse,
  notFoundResponse,
  rateLimitedResponse,
  readJsonBody,
  validationErrorResponse,
} from "../../../_lib/apiResponse";

const MAX_BODY_BYTES = 10 * 1024;

/**
 * POST /api/v1/trips/{ownerToken}/plan-b: a situation in, 0-3 checked options out (REQ-2.1 to 2.5).
 * The WHOLE run, engine included, is inside `withRequestId`, so every log line of the request
 * carries the same request ID (follow-up F8).
 * Off unless PLAN_B_ENABLED is "true": then 404. Unknown token: 404. A day that is not a trip day: 400 `outside_trip_dates`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      // Switched off by default (CLAUDE.md §15.1): no body is read and no provider is called.
      if (!isPlanBEnabled()) {
        return errorResponse(404, "not_found", "Plan B is not available yet.");
      }

      const body = await readJsonBody(request, MAX_BODY_BYTES);
      if (!body.ok) return body.response;

      const parsed = planBRequestSchema.safeParse(body.json);
      if (!parsed.success) return validationErrorResponse(parsed.error);

      const { token } = await params;
      const result = await requestPlanB(token, parsed.data);
      switch (result.kind) {
        case "ok":
          return Response.json(planBResponseSchema.parse(result.response));
        case "not_found":
          return notFoundResponse();
        case "outside_trip_dates":
          return errorResponse(
            400,
            "outside_trip_dates",
            "Plan B works on your trip days. To change your dates, edit your trip.",
          );
        case "refresh_limit_reached":
          return errorResponse(
            400,
            "refresh_limit_reached",
            "That's all we found nearby. Try a different reason or location.",
          );
        case "rate_limited":
          return rateLimitedResponse(
            "You've tried Plan B a lot just now. Please wait a few minutes and try again.",
            result.retryAfterSeconds,
          );
        case "invalid":
          return errorResponse(400, "invalid_request", result.message, [
            { path: result.path, message: result.message },
          ]);
      }
    } catch (error) {
      return failedRouteResponse(
        "app/api/v1/trips/[token]/plan-b/route.ts",
        "POST",
        error,
      );
    }
  });
}
