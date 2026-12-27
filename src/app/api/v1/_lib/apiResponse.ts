import "server-only";
import type { ZodError } from "zod";
import { log } from "@/server/logging/log";
import { errorCodeOf } from "@/server/logging/traced";
import { apiErrorSchema, type ApiError } from "@/shared/apiError";

const MAX_ISSUES = 20;

/** A JSON error response in the shape of apiErrorSchema. */
export function errorResponse(
  status: 400 | 404 | 413 | 415 | 429 | 500,
  code: ApiError["error"]["code"],
  message: string,
  issues?: { path: string; message: string }[],
  headers?: Record<string, string>,
): Response {
  return Response.json(
    apiErrorSchema.parse({ error: { code, message, issues } }),
    { status, headers },
  );
}

/** 429 with a Retry-After header (whole seconds). */
export function rateLimitedResponse(
  message: string,
  retryAfterSeconds: number,
): Response {
  return errorResponse(429, "rate_limited", message, undefined, {
    "Retry-After": String(retryAfterSeconds),
  });
}

/** 400 with one message per wrong field. Only paths and messages, never the submitted values. */
export function validationErrorResponse(error: ZodError): Response {
  return issuesResponse(
    error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  );
}

/**
 * 400 with one message per field, at most 20 (MAX_ISSUES), for issues found by the server's own
 * checks (for example Edit trip's past-days rule). The first message is the general one.
 */
export function issuesResponse(
  issues: { path: string; message: string }[],
): Response {
  const shown = issues.slice(0, MAX_ISSUES);
  return errorResponse(400, "invalid_request", shown[0].message, shown);
}

/**
 * Logs an unexpected route failure (file, function and a short error code only, never the
 * message or any content) and returns the generic 500.
 */
export function failedRouteResponse(
  file: string,
  functionName: string,
  error: unknown,
): Response {
  log("error", "route_failed", {
    file,
    function: functionName,
    errorCode: errorCodeOf(error),
  });
  return serverErrorResponse();
}

export function serverErrorResponse(): Response {
  return errorResponse(
    500,
    "server_error",
    "Something went wrong on our side. Please try again.",
  );
}

export function notFoundResponse(): Response {
  return errorResponse(
    404,
    "not_found",
    "This trip doesn't exist or was deleted",
  );
}

type BodyResult =
  { ok: true; json: unknown } | { ok: false; response: Response };

/**
 * Reads a JSON request body, stopping as soon as it is larger than `maxBytes`
 * (so a huge upload is never held in memory). Wrong or empty JSON gives a 400, too large a 413,
 * any content type other than application/json a 415 (a browser cannot send that cross-origin
 * without a preflight, so other websites cannot create trips with a plain form post).
 */
export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<BodyResult> {
  const mediaType = (request.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (mediaType !== "application/json") {
    return {
      ok: false,
      response: errorResponse(
        415,
        "invalid_request",
        "The request must be sent as application/json",
      ),
    };
  }

  const tooLarge = {
    ok: false,
    response: errorResponse(413, "invalid_request", "The request is too large"),
  } as const;

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return tooLarge;

  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return tooLarge;
      }
      chunks.push(value);
    }
  }

  const text = Buffer.concat(chunks).toString("utf8");
  try {
    return { ok: true, json: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      response: errorResponse(
        400,
        "invalid_request",
        "The request body must be valid JSON",
      ),
    };
  }
}
