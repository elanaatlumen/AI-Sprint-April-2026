# UI tests (Playwright)

Stage 0 harness: config lives in [`playwright.config.ts`](./playwright.config.ts). Specs: [`src/tests/`](./src/tests/).

**Stage 1 — authenticated session fixture**

- Implementation: [`src/fixtures/auth-fixture.ts`](./src/fixtures/auth-fixture.ts) exports an extended `test` with **`authenticatedPage`**.
- **How it works:** `POST /api/auth/signup` via Playwright’s `request` API (happy path only; Newman owns full API coverage). Cookies are captured with `storageState()` and applied to a new browser context — **no login UI**, minimal flake vs driving `/login`.
- **Uniqueness:** Email pattern includes **worker index**, **timestamp**, and **random suffix** so parallel workers avoid `409` duplicate-email collisions.
- **When to use:** Specs that need a logged-in teacher (e.g. `/mcqs`, create MCQ) should `import { test, expect } from '../fixtures/auth-fixture'` (or path-relative equivalent). **Auth form / validation** scenarios (Stage 2) should keep using `@playwright/test` directly with a **clean** context so cookies do not leak between tests.
- **Proof spec:** [`src/tests/authenticated-smoke.spec.ts`](./src/tests/authenticated-smoke.spec.ts) (loads `/mcqs` and asserts the MCQ management heading).

**Stage 2 — auth UI (login / signup)**

- Page objects: [`src/pages/login.page.ts`](./src/pages/login.page.ts), [`src/pages/signup.page.ts`](./src/pages/signup.page.ts).
- Specs: [`auth-login.spec.ts`](./src/tests/auth-login.spec.ts) (TC-auth-010 / TC-auth-011), [`auth-signup.spec.ts`](./src/tests/auth-signup.spec.ts) (TC-auth-020 / TC-auth-021).
- Setup helper: [`register-via-api.ts`](./src/helpers/register-via-api.ts) — creates users for login tests without re-testing Newman’s API matrix.
- Uses default `@playwright/test` (not `auth-fixture`): **`beforeEach`** clears cookies and storage after a real navigation (`/login`), per TEST_CASE_GUIDE.
- Does **not** repeat Stage 0’s unauthenticated `/` → `/login` redirect (covered by [`smoke.spec.ts`](./src/tests/smoke.spec.ts)).
- **OAuth / “Login with Google” / “Sign up with Google”:** These controls are **out of scope** for current Playwright auth specs. The UI shows them as separate buttons; we only target **email/password** flows. On login, [`LoginPage.submitButton`](./src/pages/login.page.ts) uses `locator("form").getByRole("button", { name: "Login", exact: true })` so the suite does not collide with the Google button’s accessible name.

**Stage 3 — MCQ list (`/mcqs`)**

- Page object: [`src/pages/mcq-list.page.ts`](./src/pages/mcq-list.page.ts).
- Seeding helper: [`src/helpers/create-mcq-via-api.ts`](./src/helpers/create-mcq-via-api.ts) — `POST /api/mcqs` via **`page.request`** so the same session cookies as the browser are used (no separate auth plumbing).
- Spec: [`mcq-list.spec.ts`](./src/tests/mcq-list.spec.ts) — **`import { test, expect } from '../fixtures/auth-fixture'`**; TC-mcq-010…012 (shell + empty state, search + no-match copy, row actions Preview/Edit/Delete with `window.confirm` handlers, **TC-mcq-012e** two-page pagination via **`seedMcqsViaAuthenticatedPage`** — 11 `POST /api/mcqs` calls, list `created_at DESC` so `…-000` lands on page 2). Titles use **`pw-mcq-w{workerIndex}-…`** / **`pw-mcq-page-w{workerIndex}-…`** prefixes for parallel safety.
- **Not covered here:** preview answer submission; **Generate with TEKS** on the create page is not exercised (TEKS remains a future stage).

**Stage 4 — MCQ create & edit (form UI)**

- Page object: [`src/pages/mcq-form.page.ts`](./src/pages/mcq-form.page.ts) — shared with the app `MCQForm` component (labels **Create MCQ** / **Update MCQ** with `exact: true`; **TEKS** button on create is out of scope for these specs).
- Spec: [`mcq-create-edit.spec.ts`](./src/tests/mcq-create-edit.spec.ts) — **TC-mcq-013** (create via `/mcqs/create`) and **TC-mcq-014** (edit via `/mcqs/[id]/edit` after API seed using `id` from `POST /api/mcqs`).
- **Still ⏳** (optional later): TEKS generation UI, preview/attempt flows, …

## Prerequisites

- Node 20+ (aligned with CI)
- App reachable at `BASE_URL` (default `http://127.0.0.1:3000`)

## Commands (from repo root)

| Command | Purpose |
|--------|---------|
| `npm run test:playwright:list` | List discovered tests (config load / no syntax errors) |
| `npm run test:playwright` | Run Playwright tests |

`playwright.config.ts` starts **`npm run dev:ci`** automatically when the server is not already running (`reuseExistingServer` is true locally). In CI, set `CI=true` so a fresh server is used.

If your environment sets `CI=true` (some IDEs do), Playwright applies **retries** from config. For a single local run without retries, use `CI= npm run test:playwright`.

## Browsers

Install Chromium once per machine (or CI image):

```bash
npx playwright install chromium
```

## Reports

HTML report under `test_suites/UI_tests/playwright-report/`; JUnit XML under `test_suites/UI_tests/test-results/playwright-junit.xml`. Both are gitignored.

## Follow-ups (revisit later)

**D1 / `d1-client` logs during `POST /api/auth/signup` (2026-04):** When running `npm run test:playwright`, the Next dev server sometimes logs `D1_ERROR: Wrong number of parameter bindings for SQL query` on paths such as `emailExists`, `createUser`, and `getUserById`, even while the same request eventually completes (`POST /api/auth/signup` **201**, `GET /mcqs` **200**) and Playwright tests **pass**. Treat as **follow-up investigation** in application DB layer / local D1 binding behavior (`lib/d1-client.ts`, `UserService`), not as a Playwright harness defect. Confirm whether logs reflect a transient retry, a logging quirk, or a real bind mismatch worth fixing in product code.
