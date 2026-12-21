import { describe, expect, it } from "vitest";
import { placeListView } from "./placeListView";

const place = { name: "Paris", placeId: "p", location: { lat: 1, lng: 2 } };
const ready = { places: [place], loading: false, message: null };
const base = {
  value: "Par",
  picked: false,
  disabled: false,
  dismissed: false,
  search: ready,
};

describe("placeListView", () => {
  it("shows options when there are results", () => {
    expect(placeListView(base).kind).toBe("options");
  });
  it("shows searching while waiting", () => {
    const search = { places: [], loading: true, message: null };
    expect(placeListView({ ...base, search }).kind).toBe("searching");
  });
  it("shows the error message", () => {
    const search = { places: [], loading: false, message: "Failed" };
    expect(placeListView({ ...base, search })).toEqual({
      kind: "message",
      text: "Failed",
    });
  });
  it("shows nothing found for searched text without results", () => {
    const search = { places: [], loading: false, message: null };
    expect(placeListView({ ...base, search }).kind).toBe("empty");
  });
  it("stays closed for text that was never searched (too short or over 80 characters)", () => {
    const search = { places: [], loading: false, message: null };
    expect(placeListView({ ...base, value: "Pa", search }).kind).toBe("closed");
    expect(placeListView({ ...base, value: "a".repeat(81), search }).kind).toBe(
      "closed",
    );
  });
  it("stays closed when picked, disabled or dismissed", () => {
    expect(placeListView({ ...base, picked: true }).kind).toBe("closed");
    expect(placeListView({ ...base, disabled: true }).kind).toBe("closed");
    expect(placeListView({ ...base, dismissed: true }).kind).toBe("closed");
  });
});
