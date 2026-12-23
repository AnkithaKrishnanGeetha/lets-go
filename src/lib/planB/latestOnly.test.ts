import { describe, expect, it } from "vitest";
import { createLatestOnly } from "./latestOnly";

describe("createLatestOnly (B-25)", () => {
  it("accepts the newest answer only", () => {
    const seq = createLatestOnly();
    const first = seq.next();
    const second = seq.next();
    expect(seq.isCurrent(first)).toBe(false);
    expect(seq.isCurrent(second)).toBe(true);
  });
  it("makes a running answer stale after bump (Change location, Skip, a chosen place)", () => {
    const seq = createLatestOnly();
    const running = seq.next();
    seq.bump();
    expect(seq.isCurrent(running)).toBe(false);
  });
});
