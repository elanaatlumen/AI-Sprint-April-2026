// ---
// test_type: ui
// module: mcq
// risk: medium
// requirement: MCQ-004
// assumptions:
//   - baseURL reaches a running app
//   - auth-fixture can POST /api/auth/signup and reuse cookies
//   - POST /api/mcqs accepts minimal valid bodies (Newman owns full API matrix)
// success_criteria:
//   - TC-mcq-010 list shell and empty state
//   - TC-mcq-011 search filters seeded row; no-match empty copy
//   - TC-mcq-012 row actions; pagination via bulk API seed (>10 rows, limit 10)
// tags: [ui, mcq]
// ---
import { test, expect } from "../fixtures/auth-fixture";
import type { Page } from "@playwright/test";
import { McqListPage } from "../pages/mcq-list.page";
import {
  createMcqViaAuthenticatedPage,
  minimalMcqBody,
  seedMcqsViaAuthenticatedPage,
} from "../helpers/create-mcq-via-api";

function uniqueTitle(workerIndex: number): string {
  return `pw-mcq-w${workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Prefix for bulk pagination seeds — unique per worker + time */
function paginationSeedPrefix(workerIndex: number): string {
  return `pw-mcq-page-w${workerIndex}-${Date.now()}`;
}

/** List index GET — not `POST /api/mcqs`, not `/api/mcqs/:id`. */
function waitForMcqListGet(page: Page) {
  return page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/mcqs" &&
      r.request().method() === "GET" &&
      r.status() === 200,
  );
}

test.describe("MCQ list — /mcqs", () => {
  /** TC-mcq-010 — shell: heading, Create, search, card; empty state for new user */
  test("TC-mcq-010 list page shell and empty state", async ({
    authenticatedPage,
  }) => {
    const list = new McqListPage(authenticatedPage);
    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    await list.expectShellVisible();
    await expect(list.emptyStateHeading()).toBeVisible();
    await expect(
      authenticatedPage.getByText("Start building your quiz by adding", {
        exact: false,
      }),
    ).toBeVisible();
  });

  /** TC-mcq-011 — seed via API; row visible; search; negative search */
  test("TC-mcq-011 search finds seeded MCQ and shows no-match empty state", async ({
    authenticatedPage,
  }, testInfo) => {
    const list = new McqListPage(authenticatedPage);
    const title = uniqueTitle(testInfo.workerIndex);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    const created = await createMcqViaAuthenticatedPage(
      authenticatedPage,
      minimalMcqBody(title),
    );
    expect(created.ok, `seed POST /api/mcqs failed: ${created.status}`).toBe(
      true,
    );

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    await expect(list.rowByTitle(title)).toBeVisible();

    const token = title.split("-").pop() ?? title;
    await list.searchInput().fill(token);
    await waitForMcqListGet(authenticatedPage);
    await expect(list.rowByTitle(title)).toBeVisible();

    await list.searchInput().fill("__no_match_pw_mcq__");
    await waitForMcqListGet(authenticatedPage);
    await expect(list.noSearchResultsHeading()).toBeVisible();
    await expect(
      authenticatedPage.getByText("Try adjusting your search terms", {
        exact: true,
      }),
    ).toBeVisible();
  });

  /**
   * TC-mcq-012 — bulk seed 11 MCQs (limit 10/page); list is `created_at DESC`, so
   * oldest `…-000` is on page 2; newest `…-010` on page 1.
   */
  test("TC-mcq-012e pagination Next/Previous across two pages", async ({
    authenticatedPage,
  }, testInfo) => {
    const list = new McqListPage(authenticatedPage);
    const prefix = paginationSeedPrefix(testInfo.workerIndex);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    await seedMcqsViaAuthenticatedPage(authenticatedPage, {
      count: 11,
      titlePrefix: prefix,
    });

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);

    await expect(list.paginationPageLabel()).toHaveText("Page 1 of 2");
    await expect(list.resultsSummary()).toContainText("of 11 results");
    await expect(list.tableBodyRows()).toHaveCount(10);
    await expect(list.rowByTitle(`${prefix}-010`)).toBeVisible();
    await expect(list.rowByTitle(`${prefix}-000`)).not.toBeVisible();

    await expect(list.previousPageButton()).toBeDisabled();
    await expect(list.nextPageButton()).toBeEnabled();

    await Promise.all([
      waitForMcqListGet(authenticatedPage),
      list.nextPageButton().click(),
    ]);

    await expect(list.paginationPageLabel()).toHaveText("Page 2 of 2");
    await expect(list.tableBodyRows()).toHaveCount(1);
    await expect(list.rowByTitle(`${prefix}-000`)).toBeVisible();
    await expect(list.rowByTitle(`${prefix}-010`)).not.toBeVisible();

    await expect(list.previousPageButton()).toBeEnabled();
    await expect(list.nextPageButton()).toBeDisabled();

    await Promise.all([
      waitForMcqListGet(authenticatedPage),
      list.previousPageButton().click(),
    ]);

    await expect(list.paginationPageLabel()).toHaveText("Page 1 of 2");
    await expect(list.rowByTitle(`${prefix}-010`)).toBeVisible();
  });

  /** TC-mcq-012 — pagination controls absent on single page */
  test("TC-mcq-012a pagination controls not shown for a single page of results", async ({
    authenticatedPage,
  }, testInfo) => {
    const list = new McqListPage(authenticatedPage);
    const title = uniqueTitle(testInfo.workerIndex);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    const created = await createMcqViaAuthenticatedPage(
      authenticatedPage,
      minimalMcqBody(title),
    );
    expect(created.ok).toBe(true);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    await expect(list.rowByTitle(title)).toBeVisible();
    await expect(
      authenticatedPage.getByRole("button", { name: "Previous", exact: true }),
    ).toHaveCount(0);
    await expect(
      authenticatedPage.getByRole("button", { name: "Next", exact: true }),
    ).toHaveCount(0);
  });

  test("TC-mcq-012b Preview navigates to preview route", async ({
    authenticatedPage,
  }, testInfo) => {
    const list = new McqListPage(authenticatedPage);
    const title = uniqueTitle(testInfo.workerIndex);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    expect(
      (
        await createMcqViaAuthenticatedPage(
          authenticatedPage,
          minimalMcqBody(title),
        )
      ).ok,
    ).toBe(true);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    await list.openRowActions(title);
    await authenticatedPage.getByRole("menuitem", { name: "Preview" }).click();
    await expect(authenticatedPage).toHaveURL(/\/mcqs\/[^/]+\/preview$/);
  });

  test("TC-mcq-012c Edit navigates to edit route", async ({
    authenticatedPage,
  }, testInfo) => {
    const list = new McqListPage(authenticatedPage);
    const title = uniqueTitle(testInfo.workerIndex);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    expect(
      (
        await createMcqViaAuthenticatedPage(
          authenticatedPage,
          minimalMcqBody(title),
        )
      ).ok,
    ).toBe(true);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    await list.openRowActions(title);
    await authenticatedPage.getByRole("menuitem", { name: "Edit" }).click();
    await expect(authenticatedPage).toHaveURL(/\/mcqs\/[^/]+\/edit$/);
  });

  /** TC-mcq-012 — `confirm()` dismiss leaves row; accept removes row */
  test("TC-mcq-012d Delete: dismiss keeps row; accept removes row", async ({
    authenticatedPage,
  }, testInfo) => {
    const list = new McqListPage(authenticatedPage);
    const title = uniqueTitle(testInfo.workerIndex);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    expect(
      (
        await createMcqViaAuthenticatedPage(
          authenticatedPage,
          minimalMcqBody(title),
        )
      ).ok,
    ).toBe(true);

    await Promise.all([waitForMcqListGet(authenticatedPage), list.goto()]);
    const row = list.rowByTitle(title);
    await expect(row).toBeVisible();

    await list.openRowActions(title);
    authenticatedPage.once("dialog", (d) => {
      expect(d.type()).toBe("confirm");
      d.dismiss();
    });
    await authenticatedPage.getByRole("menuitem", { name: "Delete" }).click();
    await expect(row).toBeVisible();

    await list.openRowActions(title);
    authenticatedPage.once("dialog", (d) => {
      expect(d.type()).toBe("confirm");
      d.accept();
    });
    await authenticatedPage.getByRole("menuitem", { name: "Delete" }).click();
    await expect(row).toHaveCount(0);
  });
});
