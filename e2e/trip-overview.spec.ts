import { expect, test } from "./support/test";
import { createTrip, dayFromToday, tripInTheFuture } from "./support/trips";

test.describe("trip overview (REQ-1.5)", () => {
  test("shows destination, dates, group, transport and deletion date", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23);
    await page.goto(`/trips/${token}`);
    await expect(
      page.getByRole("heading", { name: "Heidelberg" }),
    ).toBeVisible();
    await expect(page.getByText("2 adults, 1 child (age 6)")).toBeVisible();
    await expect(page.getByText("Walking and public transport")).toBeVisible();
    await expect(page.getByText(/^Deleted automatically on /)).toBeVisible();
  });

  test("today's card is highlighted and 'Open today' goes to today's day", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, -1, 2, [
      { day: dayFromToday(0), name: "Castle", time: "09:30" },
      { day: dayFromToday(0), name: "Ice cream" },
      { day: dayFromToday(0), name: "Museum", time: "14:00", isPlanB: true },
    ]);
    await page.goto(`/trips/${token}`);
    await expect(page.locator("[data-today]")).toHaveCount(1);
    await expect(page.locator("[data-today]")).toContainText("Today");

    const card = page.locator("[data-today]");
    // Ordered by time, the activity without a time last; Plan B badge only on the Plan B one.
    await expect(card.getByText("No set time")).toBeVisible();
    await expect(card.getByText("Plan B", { exact: true })).toHaveCount(1);
    await expect(card.locator("li").first()).toContainText("09:30");
    await expect(card.locator("li").last()).toContainText("Ice cream");

    await page.getByRole("link", { name: "Open today" }).click();
    await expect(page).toHaveURL(new RegExp(`/day/${dayFromToday(0)}$`));
  });

  test("a trip in the future has no 'Open today' and no highlighted card", async ({
    page,
    request,
  }) => {
    const token = await tripInTheFuture(request);
    await page.goto(`/trips/${token}`);
    await expect(
      page.getByRole("heading", { name: "Heidelberg" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Open today" })).toHaveCount(0);
    await expect(page.locator("[data-today]")).toHaveCount(0);
  });

  test("an empty day says 'No plans yet', 4 activities show 3 and '+1 more'", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 22, [
      { day: dayFromToday(22), name: "A", time: "09:00" },
      { day: dayFromToday(22), name: "B", time: "10:00" },
      { day: dayFromToday(22), name: "C", time: "11:00" },
      { day: dayFromToday(22), name: "D", time: "12:00" },
    ]);
    await page.goto(`/trips/${token}`);
    const cards = page.locator('a[href*="/day/"]').filter({ hasText: "Day" });
    await expect(cards.first()).toContainText("No plans yet");
    await expect(cards.last()).toContainText("+1 more");
    await expect(cards.last()).not.toContainText("12:00");
  });

  test("tapping a card goes to that day", async ({ page, request }) => {
    const token = await createTrip(request, 21, 22);
    await page.goto(`/trips/${token}`);
    await page.getByRole("link", { name: /Day 2/ }).click();
    await expect(page).toHaveURL(new RegExp(`/day/${dayFromToday(22)}$`));
  });

  test("a 14-day trip lists all 14 cards", async ({ page, request }) => {
    const token = await createTrip(request, 21, 34);
    await page.goto(`/trips/${token}`);
    await expect(
      page.locator('a[href*="/day/"]').filter({ hasText: /^Day \d+ ·/ }),
    ).toHaveCount(14);
  });

  test("'Edit trip' is disabled with a 'Coming soon' hint", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 22);
    await page.goto(`/trips/${token}`);
    await expect(
      page.getByRole("button", { name: "Edit trip" }),
    ).toBeDisabled();
    await expect(page.getByText("Coming soon")).toBeVisible();
  });
});
