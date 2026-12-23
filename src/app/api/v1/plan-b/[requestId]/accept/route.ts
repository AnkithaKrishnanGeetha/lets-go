import { z } from "zod";
import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import { acceptPlanB } from "@/server/planb/acceptPlanB";
import { isPlanBEnabled } from "@/server/planb/planBEnabled";
import {
  acceptPlanBRequestSchema,
  acceptPlanBResponseSchema,
} from "@/shared/planBApi";
import {
  errorResponse,
  failedRouteResponse,
  notFoundResponse,
  readJsonBody,
  validationErrorResponse,
} from "../../../_lib/apiResponse";

const MAX_BODY_BYTES = 2 * 1024;

/** The token of "Authorization: Bearer <token>", or "" when the header is missing or shaped differently. */
function bearerToken(request: Request): string {
  const match = /^Bearer (\S+)$/.exec(
    request.headers.get("authorization") ?? "",
  );
  return match ? match[1] : "";
}

/**
 * POST /api/v1/plan-b/{requestId}/accept: accept one option of a Plan B request (REQ-2.6).
 * The owner token is in the `Authorization: Bearer` header, never in the URL, so it cannot reach an
 * access log. Off unless PLAN_B_ENABLED is "true": then 404. Missing, wrong or unknown token: 404.
 * The whole run is inside `withRequestId` (follow-up F8).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ requestId: string }> },
): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      if (!isPlanBEnabled()) {
        return errorResponse(404, "not_found", "Plan B is not available yet.");
      }

      const token = bearerToken(request);
      if (!token) return notFoundResponse();

      const { requestId } = await params;
      if (!z.uuid().safeParse(requestId).success) {
        return errorResponse(
          400,
          "invalid_request",
          "We couldn't find those options. Please start again.",
          [{ path: "requestId", message: "Not a valid request ID" }],
        );
      }

      const body = await readJsonBody(request, MAX_BODY_BYTES);
      if (!body.ok) return body.response;
      const parsed = acceptPlanBRequestSchema.safeParse(body.json);
      if (!parsed.success) return validationErrorResponse(parsed.error);

      const result = await acceptPlanB(token, requestId, parsed.data);
      switch (result.kind) {
        case "ok":
          return Response.json(
            acceptPlanBResponseSchema.parse({ activity: result.activity }),
          );
        case "not_found":
          return notFoundResponse();
        case "outside_trip_dates":
          return errorResponse(
            400,
            "outside_trip_dates",
            "Plan B works on your trip days. To change your dates, edit your trip.",
          );
        case "invalid":
          return errorResponse(400, "invalid_request", result.message, [
            { path: result.path, message: result.message },
          ]);
      }
    } catch (error) {
      return failedRouteResponse(
        "app/api/v1/plan-b/[requestId]/accept/route.ts",
        "POST",
        error,
      );
    }
  });
}
