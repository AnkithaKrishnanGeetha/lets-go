import { beforeEach, describe, expect, it, vi } from "vitest";

const { getTripByOwnerToken } = vi.hoisted(() => ({
  getTripByOwnerToken: vi.fn(),
}));
vi.mock("@/server/trips/getTripByOwnerToken", () => ({ getTripByOwnerToken }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { DrizzleQueryError } from "drizzle-orm/errors";
import { DatabaseCaError } from "@/server/db/connectionOptions";
import { currentRequestId } from "@/server/logging/requestContext";
import { apiErrorSchema } from "@/shared/apiError";
import { getTripResponseSchema } from "@/shared/tripApi";
import { GET } from "./route";

const found = {
  trip: {
    destination: {
      name: "Heidelberg",
      placeId: "place-hd",
      location: { lat: 49.4, lng: 8.69 },
    },
    startDate: "2030-06-14",
    endDate: "2030-06-16",
    group: { adults: 2, childrenAges: [5, 8] },
    transport: "walking_public_transport",
    autoDeleteAfterTrip: false,
    activities: [],
  },
  deleteAfter: "2030-09-16",
  shareToken: "B".repeat(43),
};
const token = "A".repeat(43);

function get(tokenValue: string) {
  return GET(new Request(`http://localhost/api/v1/trips/${tokenValue}`), {
    params: Promise.resolve({ token: tokenValue }),
  });
}

describe("GET /api/v1/trips/{token}", () => {
  beforeEach(() => {
    log.mockReset();
    getTripByOwnerToken.mockReset();
    getTripByOwnerToken.mockResolvedValue(found);
  });

  it("returns 200 with the trip, its deletion date and the share token", async () => {
    const response = await get(token);

    expect(response.status).toBe(200);
    expect(getTripResponseSchema.parse(await response.json())).toEqual(found);
    expect(getTripByOwnerToken).toHaveBeenCalledWith(token);
  });

  it("never contains the owner token or a hash", async () => {
    const text = JSON.stringify(await (await get(token)).json());
    expect(text).not.toContain(token);
    expect(text).not.toMatch(/hash/i);
    expect(text).not.toContain("ownerToken");
  });

  it("answers 404 with the agreed wording when there is no such trip", async () => {
    getTripByOwnerToken.mockResolvedValue(null);

    const response = await get(token);

    expect(response.status).toBe(404);
    const body = apiErrorSchema.parse(await response.json());
    expect(body.error.code).toBe("not_found");
    expect(body.error.message).toBe("This trip doesn't exist or was deleted");
  });

  it("answers a generic 500 and leaks nothing when reading fails", async () => {
    getTripByOwnerToken.mockRejectedValue(
      new Error("SHARE_TOKEN_SECRET is not set"),
    );

    const response = await get(token);

    expect(response.status).toBe(500);
    const text = JSON.stringify(await response.json());
    expect(apiErrorSchema.safeParse(JSON.parse(text)).success).toBe(true);
    expect(text).not.toContain("SHARE_TOKEN_SECRET");
  });

  it("logs an unexpected failure with file and function only, never its message", async () => {
    getTripByOwnerToken.mockRejectedValue(
      new Error("SHARE_TOKEN_SECRET is not set"),
    );
    await get(token);
    expect(log).toHaveBeenCalledWith("error", "route_failed", {
      file: "app/api/v1/trips/[token]/route.ts",
      function: "GET",
      errorCode: "Error",
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("SHARE_TOKEN_SECRET");
    expect(JSON.stringify(log.mock.calls)).not.toContain(token);
  });

  it.each(["database_ca_missing", "database_ca_invalid"] as const)(
    "logs the stable code %s for a database certificate problem, while the answer stays the generic 500",
    async (code) => {
      getTripByOwnerToken.mockRejectedValue(
        new DatabaseCaError(code, "DATABASE_CA_CERT problem"),
      );

      const response = await get(token);

      expect(response.status).toBe(500);
      const text = JSON.stringify(await response.json());
      expect(apiErrorSchema.safeParse(JSON.parse(text)).success).toBe(true);
      expect(text).not.toContain("DATABASE_CA_CERT");
      expect(text).not.toContain(code);
      expect(log).toHaveBeenCalledWith("error", "route_failed", {
        file: "app/api/v1/trips/[token]/route.ts",
        function: "GET",
        errorCode: code,
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain("DATABASE_CA_CERT");
    },
  );

  it("logs the TLS reason when the database certificate is refused (wrong CA), while the answer stays the generic 500", async () => {
    getTripByOwnerToken.mockRejectedValue(
      new DrizzleQueryError(
        "select ...",
        [],
        Object.assign(new Error("self-signed certificate in chain"), {
          code: "SELF_SIGNED_CERT_IN_CHAIN",
        }),
      ),
    );

    const response = await get(token);

    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("CERT");
    expect(log).toHaveBeenCalledWith("error", "route_failed", {
      file: "app/api/v1/trips/[token]/route.ts",
      function: "GET",
      errorCode: "SELF_SIGNED_CERT_IN_CHAIN",
    });
  });

  it("refuses to send a field that is not in the response schema", async () => {
    getTripByOwnerToken.mockResolvedValue({ ...found, ownerToken: token });
    const response = await get(token);
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain(token);
  });

  it("runs the whole request inside a request ID", async () => {
    let seen: string | undefined;
    getTripByOwnerToken.mockImplementation(async () => {
      seen = currentRequestId();
      return found;
    });

    await get(token);

    expect(seen).toMatch(/^[0-9a-f-]{36}$/);
  });
});
