import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Dialog } from "@/components/ui/dialog";
import { TripSavedBody } from "./trip-saved-dialog";
import { TripNotFound } from "./trip-not-found";
import { TripView } from "./trip-view";

const link = "https://x.app/trips/abc";

describe("Trip saved dialog body (REQ-4.1)", () => {
  const html = renderToStaticMarkup(
    <Dialog open>
      <TripSavedBody link={link} onClose={() => {}} />
    </Dialog>,
  );
  it("has the saved message, the link and the three actions", () => {
    expect(html).toContain("Your trip is saved");
    expect(html).toContain(
      "Save this link. It&#x27;s the only way back to your trip.",
    );
    expect(html).toContain(`value="${link}"`);
    expect(html).toContain("Copy link");
    expect(html).toContain("Email it to me");
    expect(html).toContain("Go to my trip");
  });
  it("email button is a mailto with the subject and the encoded link in the body", () => {
    expect(html).toContain(
      'href="mailto:?subject=My%20Let&#x27;s%20Go%3F%20trip',
    );
    expect(html).toContain(encodeURIComponent(link));
  });
  it("tells people without an email app to copy the link, and has a live region", () => {
    expect(html).toContain("No email app? Use Copy link.");
    expect(html).toContain('role="status"');
  });
  it("tells the user the link is private and there are no accounts", () => {
    expect(html).toContain("There are no accounts");
  });
});

describe("Trip page pieces", () => {
  it("not found says the exact text and links to the landing page", () => {
    const html = renderToStaticMarkup(<TripNotFound />);
    expect(html).toContain("This trip doesn&#x27;t exist or was deleted");
    expect(html).toContain('href="/"');
  });
  it("trip view shows only the destination name", () => {
    const data = {
      trip: { destination: { name: "Heidelberg" } },
      deleteAfter: "2027-01-01",
      shareToken: null,
    } as unknown as Parameters<typeof TripView>[0]["data"];
    const html = renderToStaticMarkup(<TripView data={data} />);
    expect(html).toContain("Heidelberg");
    expect(html).not.toContain("2027-01-01");
  });
});
