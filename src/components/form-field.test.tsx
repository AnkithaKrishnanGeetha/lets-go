import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormField } from "./form-field";

const render = (props: { hint?: string; error?: string | null }) =>
  renderToStaticMarkup(
    <FormField id="x" label="Name" {...props}>
      {(c) => <input {...c} />}
    </FormField>,
  );

describe("FormField", () => {
  it("ties the label to the control", () => {
    const html = render({});
    expect(html).toContain('for="x"');
    expect(html).toContain('id="x"');
    expect(html).toContain('aria-invalid="false"');
    expect(html).not.toContain("aria-describedby");
  });
  it("shows the hint and links it to the control", () => {
    const html = render({ hint: "Up to 14 days." });
    expect(html).toContain("Up to 14 days.");
    expect(html).toContain('aria-describedby="x-hint"');
  });
  it("announces an error and marks the control invalid", () => {
    const html = render({ hint: "h", error: "Choose a date" });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Choose a date");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="x-hint x-error"');
  });
});
