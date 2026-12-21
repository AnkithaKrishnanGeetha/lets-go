import { describe, expect, it } from "vitest";
import { pendingAgeError, readChildAge } from "./childAgeInput";

describe("readChildAge", () => {
  it("accepts 0 to 17", () => {
    expect(readChildAge("0")).toBe("0");
    expect(readChildAge(" 5 ")).toBe("5");
    expect(readChildAge("17")).toBe("17");
  });
  it("rejects empty, 18, negative, decimals and text", () => {
    for (const text of ["", "  ", "18", "-1", "2.5", "abc"]) {
      expect(readChildAge(text)).toBeNull();
    }
  });
});

describe("pendingAgeError", () => {
  it("warns when the Age box holds text that was not added", () => {
    expect(pendingAgeError("5")).toBe("Tap Add child to add this age");
    expect(pendingAgeError("abc")).not.toBeNull();
  });
  it("is quiet for an empty or blank box", () => {
    expect(pendingAgeError("")).toBeNull();
    expect(pendingAgeError("  ")).toBeNull();
  });
});
