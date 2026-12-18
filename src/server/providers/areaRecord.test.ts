import { describe, expect, it } from "vitest";
import { isAreaRecord } from "./areaRecord";

describe("isAreaRecord", () => {
  it("is true when the name is the town of its own address (real Google data)", () => {
    expect(
      isAreaRecord(
        "Heidelberg",
        "Fahrtgasse 18, 69117 Heidelberg-Altstadt, Germany",
      ),
    ).toBe(true);
  });

  it("is true for the district part, ignoring case, accents and spaces", () => {
    expect(
      isAreaRecord("  ALTSTADT ", "X 1, 69117 Heidelberg-Altstadt, Germany"),
    ).toBe(true);
    expect(isAreaRecord("Düsseldorf", "Weg 1, 40213 Dusseldorf, Germany")).toBe(
      true,
    );
  });

  it("is false for real places, even with the town in the name", () => {
    expect(
      isAreaRecord(
        "Europa - Center",
        "Heidelberger Altstadt, 69115 Heidelberg, Germany",
      ),
    ).toBe(false);
    expect(
      isAreaRecord("Hotel Heidelberg", "Weg 1, 69117 Heidelberg, Germany"),
    ).toBe(false);
    expect(
      isAreaRecord(
        "Café Extrablatt Heidelberg",
        "Hauptstraße 1, 69117 Heidelberg-Altstadt, Germany",
      ),
    ).toBe(false);
  });

  it("is false when there is no address or no postal code to compare with", () => {
    expect(isAreaRecord("Heidelberg", undefined)).toBe(false);
    expect(isAreaRecord("Heidelberg", "Heidelberg, Germany")).toBe(false);
    expect(isAreaRecord("", "Weg 1, 69117 Heidelberg, Germany")).toBe(false);
  });
});
