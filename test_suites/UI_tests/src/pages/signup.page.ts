import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** POM: `/signup` */
export class SignupPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto("/signup");
  }

  title(): ReturnType<Page["getByText"]> {
    return this.page.getByText("Create an account", { exact: true });
  }

  firstNameInput(): ReturnType<Page["getByLabel"]> {
    return this.page.getByLabel("First Name");
  }

  lastNameInput(): ReturnType<Page["getByLabel"]> {
    return this.page.getByLabel("Last Name");
  }

  emailInput(): ReturnType<Page["getByLabel"]> {
    return this.page.getByLabel("Email");
  }

  /** Uses `#password` / `#confirmPassword` — avoids ambiguous label matching vs “Confirm Password”. */
  passwordInput(): Locator {
    return this.page.locator("#password");
  }

  confirmPasswordInput(): Locator {
    return this.page.locator("#confirmPassword");
  }

  submitButton(): ReturnType<Page["getByRole"]> {
    return this.page.getByRole("button", { name: "Create Account" });
  }

  signInLink(): ReturnType<Page["getByRole"]> {
    return this.page.getByRole("link", { name: "Sign in" });
  }

  /** TC-auth-020 — visible shell */
  async expectShellVisible(): Promise<void> {
    await expect(this.title()).toBeVisible();
    await expect(this.firstNameInput()).toBeVisible();
    await expect(this.lastNameInput()).toBeVisible();
    await expect(this.emailInput()).toBeVisible();
    await expect(this.passwordInput()).toBeVisible();
    await expect(this.confirmPasswordInput()).toBeVisible();
    await expect(this.submitButton()).toBeVisible();
    await expect(this.signInLink()).toBeVisible();
  }
}
