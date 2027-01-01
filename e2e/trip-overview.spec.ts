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
    // The card shows only how many activities are planned, not the activities themselves.
    await expect(card).toContainText("3 activities planned");
    await expect(card).not.toContainText("Castle");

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

  test("each card says how many activities are planned: none, one, several", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 23, [
      { day: dayFromToday(22), name: "A", time: "09:00" },
      { day: dayFromToday(23), name: "B", time: "10:00" },
      { day: dayFromToday(23), name: "C" },
      { day: dayFromToday(23), name: "D", time: "11:00" },
      { day: dayFromToday(23), name: "E", time: "12:00" },
    ]);
    await page.goto(`/trips/${token}`);
    const cards = page.locator('a[href*="/day/"]').filter({ hasText: "Day" });
    await expect(cards.nth(0)).toContainText("No plans yet");
    await expect(cards.nth(1)).toContainText("1 activity planned");
    await expect(cards.nth(2)).toContainText("4 activities planned");
    await expect(cards.nth(2)).not.toContainText("12:00");
  });

  test("tapping a card goes to that day", async ({ page, request }) => {
    const token = await createTrip(request, 21, 22);
    await page.goto(`/trips/${token}`);
    await page.getByRole("link", { name: /Day 2/ }).click();
    await expect(page).toHaveURL(new RegExp(`/day/${dayFromToday(22)}$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Day 2",
    );
  });

  test("a 14-day trip lists all 14 cards", async ({ page, request }) => {
    const token = await createTrip(request, 21, 34);
    await page.goto(`/trips/${token}`);
    await expect(
      page.locator('a[href*="/day/"]').filter({ hasText: /^Day \d+ ·/ }),
    ).toHaveCount(14);
  });

  test("'Edit trip' opens the edit screen (REQ-1.6)", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, 21, 22);
    await page.goto(`/trips/${token}`);
    await expect(page.getByText("Coming soon")).toHaveCount(0);
    await page.getByRole("link", { name: "Edit trip" }).click();
    await expect(page).toHaveURL(new RegExp(`/trips/${token}/edit$`));
  });
});
