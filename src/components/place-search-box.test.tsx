import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlaceSearchBox } from "./place-search-box";

const base = {
  id: "dest",
  label: "Destination",
  value: "",
  picked: null,
  onType: () => {},
  onPick: () => {},
};

describe("PlaceSearchBox", () => {
  it("renders a closed combobox with its label and the Google note", () => {
    const html = renderToStaticMarkup(<PlaceSearchBox {...base} />);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Destination");
    expect(html).toContain(
      "What you type here is sent to Google to find places.",
    );
  });
  it("shows an error message", () => {
    const html = renderToStaticMarkup(
      <PlaceSearchBox
        {...base}
        error="Please choose a destination from the list"
      />,
    );
    expect(html).toContain("Please choose a destination from the list");
    expect(html).toContain('aria-invalid="true"');
  });
  it("is disabled while saving, and enabled otherwise", () => {
    const on = renderToStaticMarkup(<PlaceSearchBox {...base} disabled />);
    const off = renderToStaticMarkup(<PlaceSearchBox {...base} />);
    expect(on).toContain(' disabled=""');
    expect(off).not.toContain(' disabled=""');
  });
  it("keeps the list closed and silent while disabled, even with unpicked text", () => {
    const html = renderToStaticMarkup(
      <PlaceSearchBox {...base} value="Paris" disabled />,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("No places found");
  });
  it("has an always-present live region, empty while nothing is shown", () => {
    const html = renderToStaticMarkup(<PlaceSearchBox {...base} />);
    expect(html).toContain('role="status"');
    expect(html).not.toContain("aria-activedescendant");
  });
});
