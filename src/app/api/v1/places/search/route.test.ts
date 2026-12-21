import { beforeEach, describe, expect, it, vi } from "vitest";

const { searchDestinations } = vi.hoisted(() => ({
  searchDestinations: vi.fn(),
}));
vi.mock("@/server/providers/places", () => ({ searchDestinations }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { apiErrorSchema } from "@/shared/apiError";
import { searchPlacesResponseSchema } from "@/shared/placesApi";
import { GET } from "./route";

const heidelberg = {
  name: "Heidelberg",
  placeId: "p1",
  location: { lat: 49.4, lng: 8.69 },
};

function get(query: string) {
  return GET(new Request(`http://localhost/api/v1/places/search${query}`));
}

describe("GET /api/v1/places/search", () => {
  beforeEach(() => {
    searchDestinations.mockReset();
    log.mockReset();
    searchDestinations.mockResolvedValue([heidelberg]);
  });

  it("returns the places for a valid text", async () => {
    const response = await get("?q=Heidelberg");

    expect(response.status).toBe(200);
    expect(searchPlacesResponseSchema.parse(await response.json())).toEqual({
      places: [heidelberg],
    });
    expect(searchDestinations).toHaveBeenCalledWith("Heidelberg");
  });

  it("returns at most 5 places", async () => {
    searchDestinations.mockResolvedValue(Array(8).fill(heidelberg));
    const body = await (await get("?q=Heidelberg")).json();
    expect(body.places).toHaveLength(5);
  });

  it.each([
    ["no text", ""],
    ["an empty text", "?q="],
    ["2 characters", "?q=He"],
    ["81 characters", `?q=${"a".repeat(81)}`],
  ])("answers 400 for %s and makes no Google call", async (_name, query) => {
    const response = await get(query);

    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe(
      "invalid_request",
    );
    expect(searchDestinations).not.toHaveBeenCalled();
  });

  it("answers a provider failure with the generic 500 and no details", async () => {
    searchDestinations.mockRejectedValue(new Error("secret Google detail"));

    const response = await get("?q=Heidelberg");

    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("secret");
  });

  it("never logs the typed text", async () => {
    searchDestinations.mockRejectedValue(new Error("boom"));
    await get("?q=MyPrivateHotelName");
    expect(JSON.stringify(log.mock.calls)).not.toContain("MyPrivateHotelName");
  });
});
