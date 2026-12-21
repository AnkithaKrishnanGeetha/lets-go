import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { todayIso } from "@/lib/tripForm/pastDates";
import { emptyForm } from "@/lib/tripForm/formState";
import { DatesSection } from "./dates-section";

function html(startDate: string) {
  return renderToStaticMarkup(
    <DatesSection
      state={{ ...emptyForm(), startDate }}
      dispatch={() => {}}
      errors={{}}
      disabled={false}
    />,
  );
}

describe("warning for a start date in the past", () => {
  it("shows when the start date is a few days back", () => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    expect(html(todayIso(d))).toContain("These dates are in the past");
  });
  it("is left out when the start date is more than 14 days back (the error says it)", () => {
    expect(html("2000-01-01")).not.toContain("These dates are in the past");
  });
  it("has the 14-day hint under End date, not Start date", () => {
    const out = html("");
    expect(out.indexOf("Up to 14 days.")).toBeGreaterThan(
      out.indexOf("End date"),
    );
  });
  it("is not shown for a future date or an empty date", () => {
    expect(html("2999-01-01")).not.toContain("These dates are in the past");
    expect(html("")).not.toContain("These dates are in the past");
  });
});
