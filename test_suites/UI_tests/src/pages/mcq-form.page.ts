import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * POM: shared `MCQForm` on `/mcqs/create` and `/mcqs/[id]/edit`.
 * Submit buttons use **`exact: true`** to avoid colliding with unrelated controls.
 */
export class McqFormPage {
  constructor(private readonly page: Page) {}

  async gotoCreate(): Promise<void> {
    await this.page.goto("/mcqs/create");
  }

  async gotoEdit(id: string): Promise<void> {
    await this.page.goto(`/mcqs/${id}/edit`);
  }

  headingCreate(): Locator {
    return this.page.getByRole("heading", { name: "Create MCQ", exact: true });
  }

  headingEdit(): Locator {
    return this.page.getByRole("heading", { name: "Edit MCQ", exact: true });
  }

  titleInput(): Locator {
    return this.page.getByLabel("Title *");
  }

  descriptionInput(): Locator {
    return this.page.getByLabel("Description");
  }

  questionInput(): Locator {
    return this.page.getByLabel("Question *");
  }

  /** 1-based index per placeholder `Choice 1`, `Choice 2`, … */
  choiceInput(choiceNumber: number): Locator {
    return this.page.getByPlaceholder(`Choice ${choiceNumber}`, { exact: true });
  }

  /**
   * When choices start empty, each row shows **Mark Correct** — pick by row index (0-based).
   */
  async markChoiceCorrectByIndex(choiceIndex: number): Promise<void> {
    await this.page
      .getByRole("button", { name: "Mark Correct", exact: true })
      .nth(choiceIndex)
      .click();
  }

  submitCreate(): Promise<void> {
    return this.page
      .getByRole("button", { name: "Create MCQ", exact: true })
      .click();
  }

  submitUpdate(): Promise<void> {
    return this.page
      .getByRole("button", { name: "Update MCQ", exact: true })
      .click();
  }

  async expectCreateShellVisible(): Promise<void> {
    await expect(this.headingCreate()).toBeVisible();
    await expect(
      this.page.getByText("Create a new multiple choice question", {
        exact: true,
      }),
    ).toBeVisible();
  }

  async expectEditShellVisible(): Promise<void> {
    await expect(this.headingEdit()).toBeVisible();
    await expect(
      this.page.getByText("Update your multiple choice question", {
        exact: true,
      }),
    ).toBeVisible();
  }
}
