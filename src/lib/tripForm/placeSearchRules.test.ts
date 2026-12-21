import { describe, expect, it } from "vitest";
import { SEARCH_DELAY_MS, searchTextFor } from "./placeSearchRules";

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
});
