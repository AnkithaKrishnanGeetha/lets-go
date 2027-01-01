import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/apiClient";
import { describeSaveError } from "./saveError";

describe("describeSaveError", () => {
  it("puts a 400's field messages on their fields", () => {
    const error = new ApiClientError("At least 1 adult is needed", 400, [
      { path: "group.adults", message: "At least 1 adult is needed" },
      { path: "group.childrenAges.1", message: "Too old" },
    ]);
    expect(describeSaveError(error)).toEqual({
      fieldErrors: {
        adults: "At least 1 adult is needed",
        "childAges.1": "Too old",
      },
      formError: "",
    });
  });

  it("shows the general message, not the server's wording, for an issue with no field", () => {
    const error = new ApiClientError("Invalid input: expected string", 400, [
      { path: "accommodation.name", message: "Invalid input: expected string" },
    ]);
    expect(describeSaveError(error)).toEqual({
      fieldErrors: {},
      formError: "We couldn't save your trip. Please try again.",
    });
  });

  it("keeps field messages and adds the general message when one issue has no field", () => {
    const error = new ApiClientError("x", 400, [
      { path: "group.adults", message: "At least 1 adult is needed" },
      { path: "autoDeleteAfterTrip", message: "Invalid input" },
    ]);
    expect(describeSaveError(error)).toEqual({
      fieldErrors: { adults: "At least 1 adult is needed" },
      formError: "We couldn't save your trip. Please try again.",
    });
  });

  it("shows an issue on transport in the general message, because the form has no box for it", () => {
    const error = new ApiClientError("x", 400, [
      { path: "transport", message: "Invalid option" },
    ]);
    expect(describeSaveError(error)).toEqual({
      fieldErrors: {},
      formError: "We couldn't save your trip. Please try again.",
    });
  });

  it.each([
    ["no connection", new ApiClientError("We couldn't reach the server.", 0)],
    ["a server error", new ApiClientError("Something went wrong.", 500)],
    ["a 400 with no field messages", new ApiClientError("Bad request", 400)],
    ["an unexpected error", new Error("boom")],
    ["something that is not an error", "oops"],
  ])("gives the general save message for %s", (_name, error) => {
    expect(describeSaveError(error)).toEqual({
      fieldErrors: {},
      formError: "We couldn't save your trip. Please try again.",
    });
  });

  describe("Edit trip refusals that trying again can't fix (B-45)", () => {
    it("shows 'This trip has ended and can't be edited' as itself", () => {
      const error = new ApiClientError(
        "This trip has ended and can't be edited",
        400,
        [{ path: "", message: "This trip has ended and can't be edited" }],
      );
      expect(describeSaveError(error)).toEqual({
        fieldErrors: {},
        formError: "This trip has ended and can't be edited",
      });
    });

    it("shows 'Activities on past days can't be deleted' as itself, next to field messages", () => {
      const error = new ApiClientError(
        "The end date can't be before today",
        400,
        [
          { path: "endDate", message: "The end date can't be before today" },
          {
            path: "activities",
            message: "Activities on past days can't be deleted",
          },
        ],
      );
      expect(describeSaveError(error)).toEqual({
        fieldErrors: { endDate: "The end date can't be before today" },
        formError: "Activities on past days can't be deleted",
      });
    });

    it("still hides any other server text that has no field", () => {
      const error = new ApiClientError("Something internal", 400, [
        { path: "activities", message: "Something internal" },
      ]);
      expect(describeSaveError(error).formError).toBe(
        "We couldn't save your trip. Please try again.",
      );
    });
  });
});
