import { describe, expect, it } from "vitest";
import { mayStartSave, phaseAfterSave } from "./saveGuard";

describe("mayStartSave", () => {
  it("allows a save when none has started", () => {
    expect(mayStartSave("idle")).toBe(true);
  });

  it("ignores a second tap while a save is running", () => {
    expect(mayStartSave("saving")).toBe(false);
  });

  it("ignores a tap after the trip was saved (it would create a duplicate)", () => {
    expect(mayStartSave("saved")).toBe(false);
  });
});

describe("phaseAfterSave", () => {
  it("stays blocked after a successful save", () => {
    expect(phaseAfterSave(true)).toBe("saved");
  });

  it("allows trying again after a failed save", () => {
    expect(phaseAfterSave(false)).toBe("idle");
    expect(mayStartSave(phaseAfterSave(false))).toBe(true);
  });
});
