import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Dialog } from "@/components/ui/dialog";
import { SaveNotesBody } from "./save-notes-dialog";

describe("the dialog before saving an edit (REQ-1.6)", () => {
  const html = renderToStaticMarkup(
    <Dialog open>
      <SaveNotesBody
        notes={[
          "1 activity on removed days will be deleted. Continue?",
          "Activity places may no longer match the new destination. Please check your activities.",
        ]}
        onContinue={() => {}}
        onCancel={() => {}}
      />
    </Dialog>,
  );
  it("shows every note, the removed-days question first", () => {
    const removed = html.indexOf("1 activity on removed days");
    const note = html.indexOf("Activity places may no longer match");
    expect(removed).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(removed);
  });
  it("offers Cancel and Continue", () => {
    expect(html).toContain(">Cancel<");
    expect(html).toContain(">Continue<");
  });
});
