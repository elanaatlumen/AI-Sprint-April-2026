import { test, expect } from "@playwright/test";

/**
 * Stage 0 smoke: proves Playwright + baseURL + app respond.
 * Unauthenticated users hitting / are redirected to /login (middleware).
 */
test.describe("Stage 0 — harness smoke", () => {
  test("redirects unauthenticated / to login with login UI visible", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    // CardTitle is a div in shadcn Card, not a semantic heading — assert copy instead
    await expect(
      page.getByText("Login to your account", { exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
  });
});
