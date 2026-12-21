import { describe, expect, it } from "vitest";
import { nextActiveIndex } from "./placeSearchKeys";

describe("nextActiveIndex", () => {
  it("does nothing for an empty list", () => {
    expect(nextActiveIndex(-1, "ArrowDown", 0)).toBe(-1);
    expect(nextActiveIndex(0, "ArrowUp", 0)).toBe(-1);
  });
  it("down starts at the first item and moves on", () => {
    expect(nextActiveIndex(-1, "ArrowDown", 3)).toBe(0);
    expect(nextActiveIndex(0, "ArrowDown", 3)).toBe(1);
  });
  it("down wraps from the last to the first", () => {
    expect(nextActiveIndex(2, "ArrowDown", 3)).toBe(0);
  });
  it("up starts at the last item and moves back", () => {
    expect(nextActiveIndex(-1, "ArrowUp", 3)).toBe(2);
    expect(nextActiveIndex(2, "ArrowUp", 3)).toBe(1);
  });
  it("up wraps from the first to the last", () => {
    expect(nextActiveIndex(0, "ArrowUp", 3)).toBe(2);
  });
});
