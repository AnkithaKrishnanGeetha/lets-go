import { describe, expect, it } from "vitest";
import { checkGroupFit } from "./checkGroupFit";

describe("checkGroupFit", () => {
  it.each(["bar", "nightclub", "casino"])(
    "fails %s when the group has a child",
    (category) => {
      expect(checkGroupFit(category, [8])).toBe("failed");
    },
  );

  it.each(["night_club", "Night Club", "NIGHTCLUB", "Bar", "night-club"])(
    "fails the variant spelling %s when the group has a child",
    (category) => {
      expect(checkGroupFit(category, [8])).toBe("failed");
    },
  );

  it("passes a museum when the group has a child", () => {
    expect(checkGroupFit("museum", [5, 8])).toBe("passed");
  });

  it("passes a bar for adults only", () => {
    expect(checkGroupFit("bar", [])).toBe("passed");
  });
});
