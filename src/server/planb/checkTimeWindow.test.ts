import { describe, expect, it } from "vitest";
import { checkTimeWindow } from "./checkTimeWindow";
import { toMinutes } from "./time";

describe("checkTimeWindow", () => {
  it("passes when arrival is before the deadline", () => {
    expect(checkTimeWindow(toMinutes("13:59"), "14:00")).toBe("passed");
  });

  it("fails when arrival is exactly at the deadline or later", () => {
    expect(checkTimeWindow(toMinutes("14:00"), "14:00")).toBe("failed");
    expect(checkTimeWindow(toMinutes("14:30"), "14:00")).toBe("failed");
  });

  it("fails an arrival after 22:00 when there is no later activity", () => {
    expect(checkTimeWindow(toMinutes("22:05"), "22:00")).toBe("failed");
  });
});
