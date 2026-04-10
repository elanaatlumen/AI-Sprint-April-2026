import {
  test as base,
  expect,
  request,
  type Page,
} from "@playwright/test";

/**
 * Session strategy (Stage 1):
 * - Register via POST /api/auth/signup (happy path only — Newman owns API contracts).
 * - Reuse Set-Cookie via storageState → browser context for UI tests.
 * - Unique email per fixture invocation using worker index + time + random suffix (parallel-safe).
 *
 * Use `authenticatedPage` for flows that need a logged-in teacher without driving the login UI.
 * Auth form / validation tests (Stage 2) use the default `test` + clean context instead.
 */
export const test = base.extend<{ authenticatedPage: Page }>({
  authenticatedPage: async ({ browser, baseURL }, use, testInfo) => {
    const email = `pw-w${testInfo.workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}@example.com`;

    const apiContext = await request.newContext({
      baseURL,
    });

    const response = await apiContext.post("/api/auth/signup", {
      data: {
        firstName: "Fixture",
        lastName: "Teacher",
        email,
        password: "FixturePass1!",
      },
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok()) {
      const body = await response.text();
      throw new Error(
        `Signup setup failed (${response.status()}). ${body.slice(0, 500)}`,
      );
    }

    const storageState = await apiContext.storageState();
    await apiContext.dispose();

    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export { expect };
