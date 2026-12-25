import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import { isAdminKey } from "@/server/system/adminKey";
import { getSystemStatus } from "@/server/system/getSystemStatus";
import { systemStatusSchema } from "@/shared/systemApi";
import { errorResponse, failedRouteResponse } from "../../_lib/apiResponse";
import { bearerToken } from "../../_lib/bearerToken";

/**
 * GET /api/v1/admin/system: the system dashboard figures (REQ-5.2). The owner key is in the
 * `Authorization: Bearer` header, never in the URL. A missing or wrong key, or a server without
 * ADMIN_KEY_HASH (dashboard off), gets the same 404, so the route gives nothing away.
 */
export async function GET(request: Request): Promise<Response> {
  return withRequestId(newRequestId(), async () => {
    try {
      if (!isAdminKey(bearerToken(request))) {
        return errorResponse(404, "not_found", "Not found");
      }
      return Response.json(systemStatusSchema.parse(await getSystemStatus()));
    } catch (error) {
      return failedRouteResponse(
        "app/api/v1/admin/system/route.ts",
        "GET",
        error,
      );
    }
  });
}
