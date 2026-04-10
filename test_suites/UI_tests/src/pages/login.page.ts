import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * POM: `/login` — CardTitle is a div; use text/labels, not heading role.
 *
 * **Primary login (email/password):** `submitButton()` targets the form’s submit control with
 * `{ name: "Login", exact: true }` inside `locator("form")` so it never matches **Login with Google**
 * (OAuth is a separate disabled button; we do not cover Google flows in these tests — see README).
 */
export class LoginPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto("/login");
  }

  title(): ReturnType<Page["getByText"]> {
    return this.page.getByText("Login to your account", { exact: true });
  }

  emailInput(): ReturnType<Page["getByLabel"]> {
    return this.page.getByLabel("Email");
  }

  passwordInput(): ReturnType<Page["getByLabel"]> {
    return this.page.getByLabel("Password");
  }

  /** Email/password submit only — excludes “Login with Google” via `exact: true` + form scope. */
  submitButton(): Locator {
    return this.page
      .locator("form")
      .getByRole("button", { name: "Login", exact: true });
  }

  signUpLink(): ReturnType<Page["getByRole"]> {
    return this.page.getByRole("link", { name: "Sign up" });
  }

  /** TC-auth-010 — visible shell */
  async expectShellVisible(): Promise<void> {
    await expect(this.title()).toBeVisible();
    await expect(this.emailInput()).toBeVisible();
    await expect(this.passwordInput()).toBeVisible();
    await expect(this.submitButton()).toBeVisible();
    await expect(this.signUpLink()).toBeVisible();
  }
}
