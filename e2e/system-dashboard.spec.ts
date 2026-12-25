import { expect, test } from "./support/test";
import { E2E_ADMIN_KEY } from "./support/adminKey";

test.describe("system dashboard (REQ-5.2)", () => {
  test("opens from the System link in the footer of the landing page", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator("footer").getByRole("link", { name: "System" }).click();
    await expect(page).toHaveURL(/\/system$/);
    await expect(page.getByLabel("Owner key")).toBeVisible();
  });

  test("a wrong key shows 'Wrong key' and no figures", async ({ page }) => {
    await page.goto("/system");
    await page.getByLabel("Owner key").fill("wrong-key-" + "w".repeat(40));
    await page.getByRole("button", { name: "Show" }).click();
    // Next adds its own (empty) role="alert" route announcer, so pick the one with the text.
    await expect(
      page.getByRole("alert").filter({ hasText: "Wrong key" }),
    ).toBeVisible();
    await expect(page.getByText("Trips stored")).toHaveCount(0);
  });

  test("an empty key also shows 'Wrong key' (no browser bubble)", async ({
    page,
  }) => {
    await page.goto("/system");
    await page.getByRole("button", { name: "Show" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Wrong key" }),
    ).toBeVisible();
    await expect(page.getByText("Trips stored")).toHaveCount(0);
  });

  test("a key with an emoji shows 'Wrong key', not a network error, and sends nothing", async ({
    page,
  }) => {
    let sent = 0;
    page.on("request", (r) => {
      if (r.url().includes("/api/v1/admin/system")) sent++;
    });
    await page.goto("/system");
    await page.getByLabel("Owner key").fill("key-😀-" + "k".repeat(40));
    await page.getByRole("button", { name: "Show" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Wrong key" }),
    ).toBeVisible();
    await expect(page.getByText("couldn't reach the server")).toHaveCount(0);
    expect(sent).toBe(0);
  });

  test("the right key shows the figures and 14 days of bars, with no tab bar", async ({
    page,
  }) => {
    await page.goto("/system");
    await expect(page.locator('nav[aria-label="Trip"]')).toHaveCount(0);
    await page.getByLabel("Owner key").fill(E2E_ADMIN_KEY);
    await page.getByRole("button", { name: "Show" }).click();
    await expect(page.getByText("Database ok")).toBeVisible();
    await expect(page.getByText("Trips stored")).toBeVisible();
    await expect(page.getByText("Migrations applied")).toBeVisible();
    await expect(page.getByTestId("activity-day")).toHaveCount(14);
    await expect(page.getByText("Rate limits (configured)")).toBeVisible();
  });

  test("the key is sent in a header, never in the address", async ({
    page,
  }) => {
    await page.goto("/system");
    const request = page.waitForRequest("**/api/v1/admin/system");
    await page.getByLabel("Owner key").fill(E2E_ADMIN_KEY);
    await page.getByRole("button", { name: "Show" }).click();
    const sent = await request;
    expect(sent.url()).not.toContain(E2E_ADMIN_KEY);
    expect(sent.headers()["authorization"]).toBe(`Bearer ${E2E_ADMIN_KEY}`);
    expect(page.url()).not.toContain(E2E_ADMIN_KEY);
  });

  test("a reload asks for the key again (it is not stored)", async ({
    page,
  }) => {
    await page.goto("/system");
    await page.getByLabel("Owner key").fill(E2E_ADMIN_KEY);
    await page.getByRole("button", { name: "Show" }).click();
    await expect(page.getByText("Database ok")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Owner key")).toHaveValue("");
    await expect(page.getByText("Database ok")).toHaveCount(0);
  });
});
