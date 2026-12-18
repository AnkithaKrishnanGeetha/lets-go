import { describe, expect, it } from "vitest";
import { conditionFromWmo } from "./weatherCondition";

describe("conditionFromWmo", () => {
  it("maps common WMO codes", () => {
    expect(conditionFromWmo(0)).toBe("clear");
    expect(conditionFromWmo(2)).toBe("partly_cloudy");
    expect(conditionFromWmo(3)).toBe("cloudy");
    expect(conditionFromWmo(45)).toBe("fog");
    expect(conditionFromWmo(53)).toBe("drizzle");
    expect(conditionFromWmo(61)).toBe("rain");
    expect(conditionFromWmo(81)).toBe("rain");
    expect(conditionFromWmo(71)).toBe("snow");
    expect(conditionFromWmo(86)).toBe("snow");
    expect(conditionFromWmo(95)).toBe("thunderstorm");
  });
  it("shows an unknown code as cloudy, never as rain or snow", () => {
    expect(conditionFromWmo(42)).toBe("cloudy");
    expect(conditionFromWmo(-1)).toBe("cloudy");
  });
});
