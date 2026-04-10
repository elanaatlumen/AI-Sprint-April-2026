// ---
// test_type: ui
// module: auth
// risk: high
// requirement: AUTH-004
// assumptions: [baseURL matches dev server; API signup available for setup]
// success_criteria: [login shell visible; invalid credentials surfaced; success reaches /mcqs]
// tags: [ui, auth]
// ---
import { test, expect } from "@playwright/test";
import { LoginPage } from "../pages/login.page";
import { registerUserViaApi } from "../helpers/register-via-api";

function uniqueEmail(workerIndex: number): string {
  return `auth-login-w${workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}@example.com`;
}

const KNOWN_PASSWORD = "Stage2LoginPass1!";

test.describe("Auth — login UI", () => {
  /**
   * Session hygiene (TEST_CASE_GUIDE): clean cookies + storage before auth scenarios.
   * Real page first so storage APIs are allowed.
   */
  test.beforeEach(async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/login");
    await page.evaluate(() => {
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch {
        /* noop */
      }
    });
  });

  /** TC-auth-010 */
  test("login page shows form shell and link to signup", async ({ page }) => {
    const login = new LoginPage(page);
    await login.goto();
    await login.expectShellVisible();
  });

  /** TC-auth-011 — success path (UI login, user created via API) */
  test("login with valid credentials reaches MCQ management", async ({
    page,
    baseURL,
  }, testInfo) => {
    const email = uniqueEmail(testInfo.workerIndex);
    const reg = await registerUserViaApi(baseURL, {
      email,
      password: KNOWN_PASSWORD,
    });
    expect(reg.ok, `setup signup failed with ${reg.status}`).toBeTruthy();

    const login = new LoginPage(page);
    await login.goto();
    await login.emailInput().fill(email);
    await login.passwordInput().fill(KNOWN_PASSWORD);
    await Promise.all([
      page.waitForURL(/\/mcqs$/, { timeout: 30_000 }),
      login.submitButton().click(),
    ]);

    await expect(page).toHaveURL(/\/mcqs$/);
    await expect(
      page.getByRole("heading", {
        name: "Multiple Choice Questions",
        exact: true,
      }),
    ).toBeVisible();
  });

  /** TC-auth-011 — negative */
  test("login shows error for wrong password", async ({
    page,
    baseURL,
  }, testInfo) => {
    const email = uniqueEmail(testInfo.workerIndex);
    const reg = await registerUserViaApi(baseURL, {
      email,
      password: KNOWN_PASSWORD,
    });
    expect(reg.ok, `setup signup failed with ${reg.status}`).toBeTruthy();

    const login = new LoginPage(page);
    await login.goto();
    await login.emailInput().fill(email);
    await login.passwordInput().fill("WrongPassword999!");
    await login.submitButton().click();

    await expect(page.getByText("Invalid credentials")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  /** TC-auth-011 — client validation (trimmed empty fields) */
  test("login shows error when email and password are empty after trim", async ({
    page,
  }) => {
    const login = new LoginPage(page);
    await login.goto();
    await login.emailInput().fill("   ");
    await login.passwordInput().fill("   ");
    // Allow client validation (`trim` → empty); otherwise `type="email"` / `required` can block submit
    await page
      .locator("form")
      .evaluate((form) => form.setAttribute("novalidate", ""));
    await login.submitButton().click();
    await expect(
      page.getByText("Please enter your email and password."),
    ).toBeVisible();
  });
});
