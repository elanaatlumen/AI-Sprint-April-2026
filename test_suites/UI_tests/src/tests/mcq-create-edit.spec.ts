// ---
// test_type: ui
// module: mcq
// risk: medium
// requirement: MCQ-004
// assumptions:
//   - MCQForm labels/placeholders match components/mcq-form.tsx
//   - POST /api/mcqs returns JSON with id; PUT /api/mcqs/[id] returns 200
// success_criteria:
//   - TC-mcq-013 create via UI → list shows row
//   - TC-mcq-014 edit via UI → updated title on list
// tags: [ui, mcq, form]
// ---
import { test, expect } from "../fixtures/auth-fixture";
import type { Page } from "@playwright/test";
import { McqFormPage } from "../pages/mcq-form.page";
import { McqListPage } from "../pages/mcq-list.page";
import {
  createMcqViaAuthenticatedPage,
  minimalMcqBody,
} from "../helpers/create-mcq-via-api";

function uniqueCreateTitle(workerIndex: number): string {
  return `pw-mcq-ui-create-w${workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function uniqueEditSeedTitle(workerIndex: number): string {
  return `pw-mcq-ui-edit-seed-w${workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function uniqueEditNewTitle(workerIndex: number): string {
  return `pw-mcq-ui-edit-new-w${workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function waitForMcqPostCreate(page: Page) {
  return page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/mcqs" &&
      r.request().method() === "POST" &&
      r.status() === 201,
  );
}

function waitForMcqPut(page: Page, id: string) {
  return page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/mcqs/${id}` &&
      r.request().method() === "PUT" &&
      r.status() === 200,
  );
}

function waitForMcqDetailGet(page: Page, id: string) {
  return page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/mcqs/${id}` &&
      r.request().method() === "GET" &&
      r.status() === 200,
  );
}

test.describe("MCQ create & edit — form UI", () => {
  /** TC-mcq-013 — E2E-004: create via /mcqs/create, land on /mcqs, row visible */
  test("TC-mcq-013 create MCQ via form and see it on the list", async ({
    authenticatedPage,
  }, testInfo) => {
    const form = new McqFormPage(authenticatedPage);
    const list = new McqListPage(authenticatedPage);
    const title = uniqueCreateTitle(testInfo.workerIndex);

    await form.gotoCreate();
    await form.expectCreateShellVisible();

    await form.titleInput().fill(title);
    await form.questionInput().fill("Playwright Stage 4 create — question text.");
    await form.choiceInput(1).fill("Option A");
    await form.choiceInput(2).fill("Option B");
    await form.markChoiceCorrectByIndex(0);

    await Promise.all([
      authenticatedPage.waitForURL(/\/mcqs$/),
      waitForMcqPostCreate(authenticatedPage),
      form.submitCreate(),
    ]);

    await expect(list.rowByTitle(title)).toBeVisible();
  });

  /** TC-mcq-014 — E2E-005: seed → edit title → list shows new title */
  test("TC-mcq-014 edit MCQ via form and see updated title on the list", async ({
    authenticatedPage,
  }, testInfo) => {
    const form = new McqFormPage(authenticatedPage);
    const list = new McqListPage(authenticatedPage);
    const seedTitle = uniqueEditSeedTitle(testInfo.workerIndex);
    const newTitle = uniqueEditNewTitle(testInfo.workerIndex);

    const created = await createMcqViaAuthenticatedPage(
      authenticatedPage,
      minimalMcqBody(seedTitle),
    );
    expect(created.ok, `seed failed: ${created.status}`).toBe(true);
    expect(created.id, "POST /api/mcqs should return id in JSON").toBeTruthy();
    const id = created.id as string;

    await Promise.all([
      waitForMcqDetailGet(authenticatedPage, id),
      form.gotoEdit(id),
    ]);
    await form.expectEditShellVisible();
    await expect(form.titleInput()).toHaveValue(seedTitle);

    await form.titleInput().fill(newTitle);

    await Promise.all([
      authenticatedPage.waitForURL(/\/mcqs$/),
      waitForMcqPut(authenticatedPage, id),
      form.submitUpdate(),
    ]);

    await expect(list.rowByTitle(newTitle)).toBeVisible();
    await expect(list.rowByTitle(seedTitle)).toHaveCount(0);
  });
});
