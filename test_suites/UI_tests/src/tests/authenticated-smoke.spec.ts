import { test, expect } from "../fixtures/auth-fixture";

/**
 * Stage 1 proof: authenticatedPage fixture + /mcqs shell (no login UI).
 */
test.describe("Stage 1 — authenticated fixture", () => {
  test("authenticated user sees MCQ management heading on /mcqs", async ({
    authenticatedPage,
  }) => {
    await authenticatedPage.goto("/mcqs");
    await expect(
      authenticatedPage.getByRole("heading", {
        name: "Multiple Choice Questions",
        exact: true,
      }),
    ).toBeVisible();
  });
});
