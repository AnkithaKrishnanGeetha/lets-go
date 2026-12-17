import { describe, expect, it } from "vitest";
import { toMinutes, toTime } from "./time";

describe("time helpers", () => {
  it("converts HH:mm to minutes since midnight", () => {
    expect(toMinutes("00:00")).toBe(0);
    expect(toMinutes("09:05")).toBe(545);
    expect(toMinutes("23:59")).toBe(1439);
  });

  it("converts minutes since midnight back to HH:mm", () => {
    expect(toTime(0)).toBe("00:00");
    expect(toTime(545)).toBe("09:05");
    expect(toTime(1439)).toBe("23:59");
  });
});
