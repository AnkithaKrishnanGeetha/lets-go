import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/apiClient";
import {
  SEARCH_DELAY_MS,
  searchFailureMessage,
  searchTextFor,
} from "./placeSearchRules";

describe("placeSearchRules", () => {
  it("waits 300 ms after the last keystroke", () => {
    expect(SEARCH_DELAY_MS).toBe(300);
  });

  it("does not search for 2 characters, searches from 3", () => {
    expect(searchTextFor("He")).toBeNull();
    expect(searchTextFor("Hei")).toBe("Hei");
  });

  it("ignores spaces around the text when counting", () => {
    expect(searchTextFor("  He  ")).toBeNull();
    expect(searchTextFor("  Heid  ")).toBe("Heid");
  });

  it("does not search for an empty box or more than 80 characters", () => {
    expect(searchTextFor("")).toBeNull();
    expect(searchTextFor("a".repeat(80))).toBe("a".repeat(80));
    expect(searchTextFor("a".repeat(81))).toBeNull();
  });

  describe("searchFailureMessage", () => {
    const generic = "We couldn't search for places. Please try again.";

    it("tells the user to wait when the server says there were too many searches", () => {
      const error = new ApiClientError(
        "Too many searches. Please wait a moment and try again.",
        429,
        [],
        "rate_limited",
      );
      expect(searchFailureMessage(error)).toBe(
        "Too many searches. Please wait a moment and try again.",
      );
    });

    it.each([
      [
        "a 500",
        new ApiClientError("Something went wrong.", 500, [], "server_error"),
      ],
      [
        "a 429 without the code (a platform page)",
        new ApiClientError("Busy", 429),
      ],
      ["a network error", new TypeError("fetch failed")],
      ["something that is not an error", undefined],
    ])("stays generic for %s", (_name, error) => {
      expect(searchFailureMessage(error)).toBe(generic);
    });
  });
});
