import type { Page } from "@playwright/test";
import { E2E_OTHER_PLACE_ID } from "./support/localDatabase";
import { expect, test } from "./support/test";
import { createTrip, dayFromToday } from "./support/trips";

// Edit trip (REQ-1.6, decision log #45 and #47). Every acceptance criterion, at phone and laptop
// width (the two Playwright projects). Dates are relative to today, so the specs work any day.

const TAB_BAR = 'nav[aria-label="Trip"]';
const DESTINATION_NOTE =
  "Activity places may no longer match the new destination. Please check your activities.";

const munich = {
  name: "Munich",
  placeId: E2E_OTHER_PLACE_ID,
  location: { lat: 48.14, lng: 11.58 },
};

/** Opens the overview and taps "Edit trip". */
async function openEdit(page: Page, token: string) {
  await page.goto(`/trips/${token}`);
  await page.getByRole("link", { name: "Edit trip" }).click();
  await expect(page).toHaveURL(new RegExp(`/trips/${token}/edit$`));
  await expect(page.getByRole("heading", { name: "Edit trip" })).toBeVisible();
}

/** Picks Munich in the destination search (the places API is answered by the test). */
async function pickMunich(page: Page) {
  await page.route("**/api/v1/places/search**", (route) =>
    route.fulfill({ status: 200, json: { places: [munich] } }),
  );
  await page.getByRole("combobox", { name: "Destination" }).fill("Munich");
  await page.getByRole("option", { name: "Munich" }).click();
}

const saveTrip = (page: Page) =>
  page.getByRole("button", { name: "Save trip" }).click();

/** The day card on the overview for a date offset (its link goes to that day). */
const dayCard = (page: Page, offset: number) =>
  page.locator(`a[href$="/day/${dayFromToday(offset)}"]`);

test.describe("Edit trip (REQ-1.6)", () => {
  test("AC1+AC2: every field can be changed; after Save the overview and the day view show it, with 'Trip saved'", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23, [
      { day: dayFromToday(21), name: "Castle", time: "09:00" },
      { day: dayFromToday(22), name: "Zoo" },
    ]);
    await openEdit(page, token);

    // No tab bar, no deletion choice (that stays in Settings); the form is filled from the trip.
    await expect(page.locator(TAB_BAR)).toHaveCount(0);
    await expect(
      page.getByText("Delete my trip data automatically"),
    ).toHaveCount(0);
    await expect(
      page.getByRole("combobox", { name: "Destination" }),
    ).toHaveValue("Heidelberg");
    await expect(page.getByLabel("Start date")).toHaveValue(dayFromToday(21));
    await expect(page.getByLabel("End date")).toHaveValue(dayFromToday(23));
    await expect(
      page.getByRole("button", { name: "Remove child aged 6" }),
    ).toBeVisible();
    await expect(page.getByLabel("Walking and public transport")).toBeChecked();
    await expect(page.getByLabel("Activity name")).toHaveCount(2);

    // Change everything the criterion lists.
    await pickMunich(page);
    await page.getByLabel("End date").fill(dayFromToday(24));
    await page.getByRole("button", { name: "More adults" }).click();
    await page.getByLabel("Children's ages").fill("9");
    await page.getByRole("button", { name: "Add child" }).click();
    await page.getByLabel("Car").check();
    await page.getByLabel("Activity name").nth(1).fill("Aquarium");
    await page
      .getByRole("button", { name: "Remove", exact: true })
      .first()
      .click(); // the Castle
    await page.getByRole("button", { name: "Add activity" }).click();
    await page.getByLabel("Day").nth(1).selectOption(dayFromToday(24));
    await page.getByLabel("Activity name").nth(1).fill("Boat trip");
    await saveTrip(page);
    await expect(page.getByRole("dialog")).toContainText(DESTINATION_NOTE);
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    await expect(page.getByText("Trip saved")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Munich" })).toBeVisible();
    await expect(
      page.getByText("3 adults, 2 children (ages 6 and 9)"),
    ).toBeVisible();
    await expect(page.getByText("Car", { exact: true })).toBeVisible();
    await expect(page.locator(TAB_BAR)).toHaveCount(1);
    await expect(dayCard(page, 21)).toContainText("No plans yet");
    await expect(dayCard(page, 22)).toContainText("1 activity planned");
    await expect(dayCard(page, 24)).toContainText("1 activity planned");

    // The saved trip, not just the page: a fresh load and the day view show it too.
    await page.goto(`/trips/${token}/day/${dayFromToday(22)}`);
    await expect(page.getByText("Aquarium")).toBeVisible();
    await expect(page.getByText("Zoo", { exact: true })).toHaveCount(0);
  });

  test("AC3: an invalid field is highlighted and nothing is saved", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23);
    await openEdit(page, token);
    await page.getByRole("combobox", { name: "Destination" }).fill("Munic");
    await saveTrip(page);
    await expect(
      page.getByText("Please choose a destination from the list"),
    ).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Destination" }),
    ).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/edit$/);
    await page.goto(`/trips/${token}`);
    await expect(
      page.getByRole("heading", { name: "Heidelberg" }),
    ).toBeVisible();
  });

  test("AC4: shorter dates ask before deleting activities: Cancel keeps everything, Continue deletes them", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 24, [
      { day: dayFromToday(21), name: "Castle" },
      { day: dayFromToday(23), name: "Dinner" },
      { day: dayFromToday(24), name: "Museum" },
    ]);
    await openEdit(page, token);

    // Two activities on removed days: the plural. Cancel: back in the form, nothing saved.
    await page.getByLabel("End date").fill(dayFromToday(22));
    await saveTrip(page);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(
      "2 activities on removed days will be deleted. Continue?",
    );
    await expect(dialog).not.toContainText(DESTINATION_NOTE);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/edit$/);
    await expect(page.getByLabel("End date")).toHaveValue(dayFromToday(22));
    await expect(page.getByLabel("Activity name")).toHaveCount(3);
    await page.getByRole("link", { name: "Cancel" }).click();
    await expect(dayCard(page, 24)).toContainText("1 activity planned");

    // One activity on a removed day: the singular. Continue: saved without it.
    await openEdit(page, token);
    await page.getByLabel("End date").fill(dayFromToday(23));
    await saveTrip(page);
    await expect(dialog).toContainText(
      "1 activity on removed days will be deleted. Continue?",
    );
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    await expect(dayCard(page, 24)).toHaveCount(0);
    await expect(dayCard(page, 23)).toContainText("1 activity planned");
    await expect(dayCard(page, 21)).toContainText("1 activity planned");
  });

  test("AC5: a new destination shows the note before saving; Cancel returns to the form; Continue keeps the activities", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23, [
      { day: dayFromToday(22), name: "Castle", placeName: "Heidelberg Castle" },
    ]);
    await openEdit(page, token);
    await pickMunich(page);
    await saveTrip(page);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(DESTINATION_NOTE);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page).toHaveURL(/\/edit$/);
    await expect(
      page.getByRole("combobox", { name: "Destination" }),
    ).toHaveValue("Munich");

    await saveTrip(page);
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: "Munich" })).toBeVisible();
    await expect(dayCard(page, 22)).toContainText("1 activity planned");
  });

  test("AC4+AC5: shorter dates and a new destination ask in one dialog, the removed days first", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23, [
      { day: dayFromToday(23), name: "Dinner" },
    ]);
    await openEdit(page, token);
    await pickMunich(page);
    await page.getByLabel("End date").fill(dayFromToday(22));
    await saveTrip(page);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveCount(1);
    const text = (await dialog.textContent()) ?? "";
    const removed = text.indexOf(
      "1 activity on removed days will be deleted. Continue?",
    );
    expect(removed).toBeGreaterThan(-1);
    expect(text.indexOf(DESTINATION_NOTE)).toBeGreaterThan(removed);
  });

  test("AC6: a new end date recalculates the deletion date", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23);
    await page.goto(`/trips/${token}`);
    const deletion = page.getByText(/^Deleted automatically on /);
    const before = await deletion.textContent();
    await page.getByRole("link", { name: "Edit trip" }).click();
    await page.getByLabel("End date").fill(dayFromToday(34));
    await saveTrip(page);
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    await expect(deletion).not.toHaveText(before ?? "");
    await page.reload();
    await expect(deletion).not.toHaveText(before ?? "");
  });

  test("AC7: Cancel goes back to the overview and changes nothing", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23);
    await openEdit(page, token);
    await page.getByRole("button", { name: "More adults" }).click();
    await page.getByLabel("Car").check();
    await page.getByRole("link", { name: "Cancel" }).click();
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    await expect(page.getByText("2 adults, 1 child (age 6)")).toBeVisible();
    await page.reload();
    await expect(page.getByText("2 adults, 1 child (age 6)")).toBeVisible();
    await expect(page.getByText("Walking and public transport")).toBeVisible();
  });

  test("AC8: during the trip the start date and past activities are locked; today and the trip-wide fields can be changed", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, -1, 2, [
      { day: dayFromToday(-1), name: "Castle", time: "09:00" },
      { day: dayFromToday(0), name: "Zoo", time: "14:00" },
    ]);
    await openEdit(page, token);

    await expect(page.getByLabel("Start date")).toBeDisabled();
    await expect(page.getByText("These dates are in the past")).toHaveCount(0);
    const locked = page.locator("[data-locked-activity]");
    await expect(locked).toHaveCount(1);
    await expect(locked).toContainText("Castle");
    await expect(locked).toContainText("Past day, can't be changed");
    await expect(locked.getByRole("button")).toHaveCount(0);
    // Only today's activity has boxes, and its day choice starts today.
    await expect(page.getByLabel("Activity name")).toHaveCount(1);
    await expect(page.getByLabel("Activity name")).toHaveValue("Zoo");
    const days = await page
      .getByLabel("Day")
      .locator("option:not([value=''])")
      .evaluateAll((options) =>
        options.map((o) => (o as HTMLOptionElement).value),
      );
    expect(days).toEqual([dayFromToday(0), dayFromToday(1), dayFromToday(2)]);

    // The end date can't be before today.
    await page.getByLabel("End date").fill(dayFromToday(-1));
    await saveTrip(page);
    await expect(
      page.getByText("The end date can't be before today"),
    ).toBeVisible();

    // Today's activity, the group and the transport can be changed and are saved.
    await page.getByLabel("End date").fill(dayFromToday(3));
    await page.getByLabel("Time (optional)").fill("15:30");
    await page.getByRole("button", { name: "More adults" }).click();
    await page.getByLabel("Car").check();
    await saveTrip(page);
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    await expect(page.getByText("Trip saved")).toBeVisible();
    await expect(page.getByText("3 adults, 1 child (age 6)")).toBeVisible();
    await expect(page.getByText("Car", { exact: true })).toBeVisible();
    await expect(dayCard(page, -1)).toContainText("1 activity planned");
    await page.goto(`/trips/${token}/day/${dayFromToday(0)}`);
    await expect(page.getByText("15:30")).toBeVisible();
  });

  test("AC9: an ended trip offers no 'Edit trip', and its edit page says it can't be edited", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, -10, -8);
    await page.goto(`/trips/${token}`);
    await expect(
      page.getByRole("heading", { name: "Heidelberg" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit trip" })).toHaveCount(0);

    await page.goto(`/trips/${token}/edit`);
    await expect(
      page.getByText("This trip has ended and can't be edited"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Save trip" })).toHaveCount(
      0,
    );
    await page.getByRole("link", { name: "Back to your trip" }).click();
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
  });

  test("AC10: before the trip the start date can't be set before today", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23);
    await openEdit(page, token);
    await expect(page.getByLabel("Start date")).toBeEnabled();
    await page.getByLabel("Start date").fill(dayFromToday(-1));
    await saveTrip(page);
    await expect(
      page.getByText("The start date can't be before today"),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/edit$/);
  });

  test("B-45: a server refusal that trying again can't fix is shown as itself", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23);
    const refusal = "Activities on past days can't be deleted";
    await page.route("**/api/v1/trips/*?today=*", (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({
            status: 400,
            json: {
              error: {
                code: "invalid_request",
                message: refusal,
                issues: [{ path: "activities", message: refusal }],
              },
            },
          })
        : route.fallback(),
    );
    await openEdit(page, token);
    await saveTrip(page);
    await expect(
      page.getByRole("alert").filter({ hasText: refusal }),
    ).toBeVisible();
    await expect(page.getByText("We couldn't save your trip")).toHaveCount(0);
    await expect(page).toHaveURL(/\/edit$/);
  });

  test("review D1: the edit form loads the trip fresh, so a change made elsewhere meanwhile is kept", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23, [
      { day: dayFromToday(21), name: "Castle" },
    ]);
    // Julia's tab loads the trip and stays open.
    await page.goto(`/trips/${token}`);
    await expect(dayCard(page, 22)).toContainText("No plans yet");

    // Meanwhile her partner adds the Museum on another phone (the real PATCH, as Edit trip sends it).
    const current = await (await request.get(`/api/v1/trips/${token}`)).json();
    const partner = await request.patch(
      `/api/v1/trips/${token}?today=${dayFromToday(0)}`,
      {
        data: {
          ...current.trip,
          activities: [
            ...current.trip.activities,
            { day: dayFromToday(22), name: "Museum" },
          ],
        },
      },
    );
    expect(partner.ok()).toBe(true);

    // Julia, still on her old tab, opens Edit trip: the form shows the Museum too.
    await page.getByRole("link", { name: "Edit trip" }).click();
    await expect(page.getByLabel("Activity name")).toHaveCount(2);
    await expect(page.getByLabel("Activity name").nth(1)).toHaveValue("Museum");

    // Her own change (transport) is saved, and the Museum stays.
    await page.getByLabel("Car").check();
    await saveTrip(page);
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    await page.reload();
    await expect(page.getByText("Car", { exact: true })).toBeVisible();
    await expect(dayCard(page, 22)).toContainText("1 activity planned");
    await expect(dayCard(page, 21)).toContainText("1 activity planned");
  });

  test("review D1: when the fresh load fails, no form is shown and Try again loads it", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23);
    await page.goto(`/trips/${token}`);
    await expect(
      page.getByRole("heading", { name: "Heidelberg" }),
    ).toBeVisible();

    const tripApi = `**/api/v1/trips/${token}`;
    await page.route(tripApi, (route) =>
      route.fulfill({
        status: 500,
        json: {
          error: { code: "server_error", message: "Something went wrong" },
        },
      }),
    );
    await page.getByRole("link", { name: "Edit trip" }).click();
    await expect(
      page.getByText("We couldn't load your trip. Please try again."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Save trip" })).toHaveCount(
      0,
    );

    await page.unroute(tripApi);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("button", { name: "Save trip" })).toBeVisible();
    await expect(page.getByLabel("Start date")).toHaveValue(dayFromToday(21));
  });
});
