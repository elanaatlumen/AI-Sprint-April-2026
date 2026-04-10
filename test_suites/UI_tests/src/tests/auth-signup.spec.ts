// ---
// test_type: ui
// module: auth
// risk: high
// requirement: AUTH-004
// assumptions: [baseURL matches dev server]
// success_criteria: [signup shell visible; success reaches /mcqs; duplicate email surfaced]
// tags: [ui, auth]
// ---
import { test, expect } from "@playwright/test";
import { SignupPage } from "../pages/signup.page";
import { registerUserViaApi } from "../helpers/register-via-api";

function uniqueEmail(workerIndex: number): string {
  return `auth-signup-w${workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}@example.com`;
}

test.describe("Auth — signup UI", () => {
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

  /** TC-auth-020 */
  test("signup page shows form shell and link to sign in", async ({ page }) => {
    const signup = new SignupPage(page);
    await signup.goto();
    await signup.expectShellVisible();
  });

  /** TC-auth-021 — happy path */
  test("signup with new user lands on MCQ management", async ({
    page,
  }, testInfo) => {
    const email = uniqueEmail(testInfo.workerIndex);
    const signup = new SignupPage(page);
    await signup.goto();

    await signup.firstNameInput().fill("Pat");
    await signup.lastNameInput().fill("Lee");
    await signup.emailInput().fill(email);
    await signup.passwordInput().fill("SignupPass1!");
    await signup.confirmPasswordInput().fill("SignupPass1!");
    await Promise.all([
      page.waitForURL(/\/mcqs$/, { timeout: 30_000 }),
      signup.submitButton().click(),
    ]);

    await expect(page).toHaveURL(/\/mcqs$/);
    await expect(
      page.getByRole("heading", {
        name: "Multiple Choice Questions",
        exact: true,
      }),
    ).toBeVisible();
  });

  /** TC-auth-021 — duplicate email */
  test("signup shows error when email already exists", async ({
    page,
    baseURL,
  }, testInfo) => {
    const email = uniqueEmail(testInfo.workerIndex);
    const password = "DupEmailPass1!";
    const reg = await registerUserViaApi(baseURL, {
      email,
      password,
    });
    expect(reg.ok, `setup signup failed with ${reg.status}`).toBeTruthy();

    const signup = new SignupPage(page);
    await signup.goto();
    await signup.firstNameInput().fill("Sam");
    await signup.lastNameInput().fill("Dup");
    await signup.emailInput().fill(email);
    await signup.passwordInput().fill(password);
    await signup.confirmPasswordInput().fill(password);
    await signup.submitButton().click();

    await expect(page.getByText("Email already exists")).toBeVisible();
    await expect(page).toHaveURL(/\/signup/);
  });

  test("signup shows error when required fields are empty after trim", async ({
    page,
  }) => {
    const signup = new SignupPage(page);
    await signup.goto();
    await signup.firstNameInput().fill(" ");
    await signup.lastNameInput().fill(" ");
    await signup.emailInput().fill(" ");
    await signup.passwordInput().fill(" ");
    await signup.confirmPasswordInput().fill(" ");
    // Allow React client validation to run (HTML `required` otherwise blocks submit)
    await page
      .locator("form")
      .evaluate((form) => form.setAttribute("novalidate", ""));
    await signup.submitButton().click();
    await expect(page.getByText("Please fill in all fields.")).toBeVisible();
  });
});
