import { describe, expect, it } from "vitest";
import { googleTypesFor } from "./disruptionCategories";

describe("googleTypesFor", () => {
  it("Bored, Traffic and free text also search historical places, tourist attractions and parks", () => {
    for (const reason of ["bored", "traffic", "free_text"] as const) {
      expect(googleTypesFor[reason]).toEqual(
        expect.arrayContaining([
          "historical_landmark",
          "tourist_attraction",
          "park",
        ]),
      );
    }
  });

  it("Rain stays indoors and Sick searches cafés, pharmacies and hospitals", () => {
    expect(googleTypesFor.rain).not.toContain("historical_landmark");
    expect(googleTypesFor.rain).not.toContain("park");
    expect(googleTypesFor.sick).toEqual(["cafe", "pharmacy", "hospital"]);
  });
});
