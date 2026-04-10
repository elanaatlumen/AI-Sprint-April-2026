import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** POM: `/mcqs` — list, search, table, row actions (dropdown). */
export class McqListPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto("/mcqs");
  }

  heading(): Locator {
    return this.page.getByRole("heading", {
      name: "Multiple Choice Questions",
      exact: true,
    });
  }

  /** Top “Create MCQ” (first in DOM — header; empty state has a second). */
  createMcqButton(): Locator {
    return this.page.getByRole("button", { name: "Create MCQ" }).first();
  }

  searchInput(): Locator {
    return this.page.getByPlaceholder("Search MCQs...");
  }

  cardTitle(): Locator {
    return this.page.getByText("MCQ Management", { exact: true });
  }

  dataTable(): Locator {
    return this.page.getByRole("table");
  }

  /** Rows in tbody only (excludes header). */
  tableBodyRows(): Locator {
    return this.page.locator("tbody").getByRole("row");
  }

  rowByTitle(title: string): Locator {
    return this.page
      .locator("tbody")
      .getByRole("row")
      .filter({ hasText: title });
  }

  /** Opens the actions menu for the row that displays `title` in the title cell. */
  async openRowActions(title: string): Promise<void> {
    const row = this.rowByTitle(title);
    await row.getByRole("button").click();
  }

  emptyStateHeading(): Locator {
    return this.page.getByRole("heading", { name: "No MCQs yet", exact: true });
  }

  noSearchResultsHeading(): Locator {
    return this.page.getByRole("heading", {
      name: "No MCQs found",
      exact: true,
    });
  }

  /** Pagination — only rendered when `pagination.pages > 1`. Use `exact: true` so Next.js Dev Tools (“Open Next.js Dev Tools”) does not match “Next”. */
  previousPageButton(): Locator {
    return this.page.getByRole("button", { name: "Previous", exact: true });
  }

  nextPageButton(): Locator {
    return this.page.getByRole("button", { name: "Next", exact: true });
  }

  /** e.g. "Page 1 of 2" — only when pagination is shown */
  paginationPageLabel(): Locator {
    return this.page.getByText(/^Page \d+ of \d+$/);
  }

  resultsSummary(): Locator {
    return this.page.getByText(/^Showing \d+ to \d+ of \d+ results$/);
  }

  /** TC-mcq-010 — shell + empty or table region */
  async expectShellVisible(): Promise<void> {
    await expect(this.heading()).toBeVisible();
    await expect(
      this.page.getByText("Create and manage your quiz questions", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(this.createMcqButton()).toBeVisible();
    await expect(this.cardTitle()).toBeVisible();
    await expect(this.searchInput()).toBeVisible();
  }
}
