import { beforeEach, describe, expect, it, vi } from "vitest";

const { findTripByOwnerTokenHash } = vi.hoisted(() => ({
  findTripByOwnerTokenHash: vi.fn(),
}));
vi.mock("@/server/db/tripQueries", () => ({ findTripByOwnerTokenHash }));

import { findTripByOwnerToken } from "./findTripByOwnerToken";
import { hashToken } from "./hashToken";

const WELL_FORMED = "A".repeat(43);

describe("findTripByOwnerToken", () => {
  beforeEach(() => findTripByOwnerTokenHash.mockReset());

  it.each([
    ["an empty string", ""],
    ["a short string", "abc"],
    ["a 43-character string with a bad character", "A".repeat(42) + "+"],
    ["a megabyte string", "A".repeat(1_000_000)],
  ])(
    "returns null for %s without asking the database",
    async (_name, token) => {
      expect(await findTripByOwnerToken(token)).toBeNull();
      expect(findTripByOwnerTokenHash).not.toHaveBeenCalled();
    },
  );

  it("looks the trip up by the token's hash, never by the token itself", async () => {
    findTripByOwnerTokenHash.mockResolvedValue(null);

    await findTripByOwnerToken(WELL_FORMED);

    expect(findTripByOwnerTokenHash).toHaveBeenCalledTimes(1);
    expect(findTripByOwnerTokenHash).toHaveBeenCalledWith(
      hashToken(WELL_FORMED),
    );
    expect(findTripByOwnerTokenHash).not.toHaveBeenCalledWith(WELL_FORMED);
  });

  it("returns null for a well-formed token that matches no trip", async () => {
    findTripByOwnerTokenHash.mockResolvedValue(null);

    expect(await findTripByOwnerToken(WELL_FORMED)).toBeNull();
  });

  it("returns the stored trip for a known token", async () => {
    const stored = { trip: { id: "trip-1" }, activities: [] };
    findTripByOwnerTokenHash.mockResolvedValue(stored);

    expect(await findTripByOwnerToken(WELL_FORMED)).toBe(stored);
  });
});
