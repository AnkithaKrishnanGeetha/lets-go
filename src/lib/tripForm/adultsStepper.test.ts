import { describe, expect, it } from "vitest";
import { stepAdults } from "./adultsStepper";

describe("stepAdults", () => {
  it("the first + sets 1", () => {
    expect(stepAdults("", 1)).toBe("1");
  });
  it("− on an empty box does nothing", () => {
    expect(stepAdults("", -1)).toBe("");
  });
  it("+ and − move by one", () => {
    expect(stepAdults("2", 1)).toBe("3");
    expect(stepAdults("3", -1)).toBe("2");
  });
  it("− stops at 1", () => {
    expect(stepAdults("1", -1)).toBe("1");
  });
  it("+ stops at 10", () => {
    expect(stepAdults("10", 1)).toBe("10");
    expect(stepAdults("9", 1)).toBe("10");
  });
  it("treats a value that is not a whole number like an empty box", () => {
    expect(stepAdults("abc", 1)).toBe("1");
    expect(stepAdults("2.5", 1)).toBe("1");
  });
});
