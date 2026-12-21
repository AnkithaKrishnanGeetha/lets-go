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
});
