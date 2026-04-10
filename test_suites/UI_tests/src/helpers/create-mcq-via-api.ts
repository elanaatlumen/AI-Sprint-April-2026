import type { Page } from "@playwright/test";

/** Minimal valid POST body for `/api/mcqs` (Newman owns contract depth). */
export type CreateMcqBody = {
  title: string;
  question: string;
  description?: string;
  choices: Array<{
    choice_text: string;
    is_correct: boolean;
    order_index: number;
  }>;
};

/** Two choices, one correct — satisfies server validation. */
export function minimalMcqBody(
  title: string,
  question = "Test question text for UI seed.",
): CreateMcqBody {
  return {
    title,
    question,
    description: "",
    choices: [
      { choice_text: "Correct", is_correct: true, order_index: 0 },
      { choice_text: "Wrong", is_correct: false, order_index: 1 },
    ],
  };
}

/**
 * Creates an MCQ using the same cookie jar as the logged-in `page`
 * (`page.request` shares storage with the browser — no separate auth header).
 */
export async function createMcqViaAuthenticatedPage(
  page: Page,
  body: CreateMcqBody,
): Promise<{ ok: boolean; status: number; id?: string }> {
  const res = await page.request.post("/api/mcqs", {
    data: body,
    headers: { "Content-Type": "application/json" },
  });
  const status = res.status();
  if (!res.ok()) {
    return { ok: false, status };
  }
  try {
    const json = (await res.json()) as { id?: string };
    return { ok: true, status, id: json.id };
  } catch {
    return { ok: true, status };
  }
}

/**
 * Creates `count` MCQs sequentially (same session as `page`).
 * Titles: `${titlePrefix}-${index padded to 3 digits}` — stable for assertions.
 * List UI orders by `created_at DESC`, so the lowest index is oldest and appears last (e.g. page 2 when count > 10).
 */
export async function seedMcqsViaAuthenticatedPage(
  page: Page,
  options: { count: number; titlePrefix: string },
): Promise<void> {
  const { count, titlePrefix } = options;
  for (let i = 0; i < count; i++) {
    const title = `${titlePrefix}-${i.toString().padStart(3, "0")}`;
    const result = await createMcqViaAuthenticatedPage(
      page,
      minimalMcqBody(title),
    );
    if (!result.ok) {
      throw new Error(
        `seedMcqsViaAuthenticatedPage: POST ${i + 1}/${count} failed with status ${result.status} (title=${title})`,
      );
    }
  }
}
