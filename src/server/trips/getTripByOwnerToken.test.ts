import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findTripByOwnerTokenHash, log } = vi.hoisted(() => ({
  findTripByOwnerTokenHash: vi.fn(),
  log: vi.fn(),
}));
// Only the finder is mocked: any write function would be undefined here and make the call throw.
vi.mock("@/server/db/tripQueries", () => ({ findTripByOwnerTokenHash }));
vi.mock("@/server/logging/log", () => ({ log }));

import { createToken } from "@/server/tokens/createToken";
import { deriveShareToken } from "@/server/tokens/deriveShareToken";
import { hashToken } from "@/server/tokens/hashToken";
import { getTripByOwnerToken } from "./getTripByOwnerToken";
import { sampleTrip } from "./sampleTrip";
import { tripToRows } from "./tripToRows";

describe("getTripByOwnerToken, input that is not shaped like a token", () => {
  beforeEach(() => {
    findTripByOwnerTokenHash.mockReset();
    vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["an empty string", ""],
    ["a short string", "abc"],
    ["a 43-character string with a bad character", "A".repeat(42) + "+"],
    ["a megabyte string", "A".repeat(1_000_000)],
  ])(
    "returns null for %s without asking the database",
    async (_name, token) => {
      expect(await getTripByOwnerToken(token)).toBeNull();
      expect(findTripByOwnerTokenHash).not.toHaveBeenCalled();
    },
  );

  it("asks the database for a well-formed token, with its hash and not the token", async () => {
    findTripByOwnerTokenHash.mockResolvedValue(null);
    const token = "A".repeat(43);
    expect(await getTripByOwnerToken(token)).toBeNull();
    expect(findTripByOwnerTokenHash).toHaveBeenCalledTimes(1);
    const [argument] = findTripByOwnerTokenHash.mock.calls[0];
    expect(argument).toMatch(/^[0-9a-f]{64}$/);
    expect(argument).not.toBe(token);
  });

  it("fails before any database work when SHARE_TOKEN_SECRET is missing", async () => {
    vi.stubEnv("SHARE_TOKEN_SECRET", "");
    await expect(getTripByOwnerToken("A".repeat(43))).rejects.toThrow(
      "SHARE_TOKEN_SECRET is not set",
    );
    expect(findTripByOwnerTokenHash).not.toHaveBeenCalled();
  });
});

describe("getTripByOwnerToken, share token check", () => {
  const SECRET = "test-secret-" + "x".repeat(32);

  // What the database would return for sampleTrip saved with the given share hash.
  function storedWith(ownerHash: string, shareHash: string) {
    const { tripRow, activityRows } = tripToRows(sampleTrip, {
      ownerTokenHash: ownerHash,
      shareTokenHash: shareHash,
      deleteAfter: "2030-09-16",
    });
    return {
      trip: { id: "trip-1", createdAt: new Date(), ...tripRow },
      activities: activityRows.map((row, index) => ({
        id: `activity-${index}`,
        tripId: "trip-1",
        ...row,
      })),
    };
  }

  // sampleTrip as read back: each activity with the ID of its row.
  const sampleWithIds = {
    ...sampleTrip,
    activities: sampleTrip.activities.map((activity, index) => ({
      id: `activity-${index}`,
      ...activity,
    })),
  };

  const mismatchLogs = () =>
    log.mock.calls.filter(([, event]) => event === "share_token_mismatch");

  beforeEach(() => {
    findTripByOwnerTokenHash.mockReset();
    log.mockReset();
    vi.stubEnv("SHARE_TOKEN_SECRET", SECRET);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["missing", ""],
    ["too short", "a".repeat(31)],
    ["ending with a newline", SECRET + "\n"],
  ])(
    "throws, and does not return shareToken null, when the secret is %s",
    async (_name, secret) => {
      vi.stubEnv("SHARE_TOKEN_SECRET", secret);
      const owner = createToken();
      findTripByOwnerTokenHash.mockResolvedValue(
        storedWith(owner.hash, hashToken("any")),
      );

      await expect(getTripByOwnerToken(owner.token)).rejects.toThrow(
        /SHARE_TOKEN_SECRET/,
      );
      expect(findTripByOwnerTokenHash).not.toHaveBeenCalled();
      expect(mismatchLogs()).toHaveLength(0);
    },
  );

  it("returns the share token and logs no error when the stored hash matches", async () => {
    const owner = createToken();
    const share = deriveShareToken(owner.token);
    findTripByOwnerTokenHash.mockResolvedValue(
      storedWith(owner.hash, hashToken(share)),
    );

    const result = await getTripByOwnerToken(owner.token);

    expect(result?.shareToken).toBe(share);
    expect(result?.trip).toEqual(sampleWithIds);
    expect(result?.deleteAfter).toBe("2030-09-16");
    expect(mismatchLogs()).toHaveLength(0);
  });

  it("still returns the trip, with shareToken null and one error log, when the stored hash does not match", async () => {
    const owner = createToken();
    // Saved earlier with a different secret: its hash is not the hash of today's share token.
    findTripByOwnerTokenHash.mockResolvedValue(
      storedWith(
        owner.hash,
        hashToken("a-share-token-made-with-another-secret"),
      ),
    );

    const result = await getTripByOwnerToken(owner.token);

    expect(result?.shareToken).toBeNull();
    expect(result?.trip).toEqual(sampleWithIds);
    expect(result?.deleteAfter).toBe("2030-09-16");
    expect(mismatchLogs()).toHaveLength(1);
  });

  it("logs only the file and function name on a mismatch, never a token or trip content", async () => {
    const owner = createToken();
    findTripByOwnerTokenHash.mockResolvedValue(
      storedWith(owner.hash, hashToken("something-else")),
    );

    await getTripByOwnerToken(owner.token);

    const [level, event, fields] = mismatchLogs()[0];
    expect(level).toBe("error");
    expect(event).toBe("share_token_mismatch");
    expect(fields).toEqual({
      file: "trips/getTripByOwnerToken.ts",
      function: "getTripByOwnerToken",
    });
    const everything = JSON.stringify(log.mock.calls);
    expect(everything).not.toContain(owner.token);
    expect(everything).not.toContain(deriveShareToken(owner.token));
    expect(everything).not.toContain(sampleTrip.destination.name);
  });
});
