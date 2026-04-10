# QuizMaker Test Plan

**Version**: 1.18 (Draft)  
**Last Updated**: 2026-04-10  
**Status**: Draft for Review

**Living document**: Keep this file aligned with the repo. When you add or change automated tests, update [Current Status](#current-status), [Living document — unit tests & documented behaviors](#living-document--unit-tests--documented-behaviors), and [Document History](#document-history). Run `npm run test:run` before recording counts.

**Influenced by**:

- [docs/TEST_PLAN_TEMPLATE.md](./docs/TEST_PLAN_TEMPLATE.md) — document structure and governance
- [docs/TEST_CASE_GUIDE.MD](./docs/TEST_CASE_GUIDE.MD) — conventions, metadata headers, pyramid alignment, bug-handling rules

**Requirements sources** (no functionality invented beyond these):

- [docs/BASIC_AUTHENTICATION.md](./docs/BASIC_AUTHENTICATION.md)
- [docs/MCQ_CRUD.md](./docs/MCQ_CRUD.md)
- [docs/TEKS_ALIGNED_MCQ.md](./docs/TEKS_ALIGNED_MCQ.md)

---

## Table of Contents

- [Document Purpose](#document-purpose)
- [Executive Summary](#executive-summary)
- [Requirement IDs and Traceability](#requirement-ids-and-traceability)
- [Testing Methodologies](#testing-methodologies)
- [Tools and Frameworks](#tools-and-frameworks)
- [OpenAI Live Calls Feature Flag](#openai-live-calls-feature-flag)
- [Test Conventions (from TEST_CASE_GUIDE)](#test-conventions-from-test_case_guide)
- [Risk-Based Prioritization](#risk-based-prioritization)
- [Coverage by Requirement](#coverage-by-requirement)
- [Major End-to-End Test Scenarios](#major-end-to-end-test-scenarios)
- [Implementation Phases](#implementation-phases)
- [Unit Test Implementation Plan](#unit-test-implementation-plan)
- [Living document — unit tests & documented behaviors](#living-document--unit-tests--documented-behaviors)
- [Integration harness (Newman)](#integration-harness-newman) *(subsection under Living document)*
- [Authentication API collection (Newman) — review notes](#authentication-api-collection-newman--review-notes) *(subsection under Living document)*
- [Security and Compliance (OWASP WSTG)](#security-and-compliance-owasp-wstg)
- [Explicit Exclusions (This Phase)](#explicit-exclusions-this-phase)
- [Test Data and Cleanup Policy](#test-data-and-cleanup-policy)
- [Risk Assessment and Coverage Gaps](#risk-assessment-and-coverage-gaps)
- [Integrated API suites — review notes](#integrated-api-suites--review-notes-coverage--security) *(subsection under Risk Assessment)*
- [CI/CD and Reporting](#cicd-and-reporting)
- [Bugs](#bugs)
- [Document History](#document-history)

---

## Document Purpose

This test plan defines **risk-based** strategy, **test pyramid** distribution, traceability to requirement documents, and **layered automation** (unit, integration, UI/E2E) for QuizMaker. It is the single reference for how tests align with [docs/BASIC_AUTHENTICATION.md](./docs/BASIC_AUTHENTICATION.md), [docs/MCQ_CRUD.md](./docs/MCQ_CRUD.md), and [docs/TEKS_ALIGNED_MCQ.md](./docs/TEKS_ALIGNED_MCQ.md).

---

## Executive Summary

### Testing Approach

QuizMaker uses a **test pyramid**:

| Layer | Focus | Volume | Speed |
|--------|--------|--------|--------|
| **Unit (Vitest)** | Services, validation, auth helpers, pure UI logic | Highest | Fastest |
| **Integration (Postman + Newman)** | HTTP APIs, cookies/session, D1-backed behavior, JSON contracts | Medium | Medium |
| **UI / E2E (Playwright)** | Critical journeys, smoke, security-relevant browser behavior | Lowest | Slowest |

### Philosophy (aligned with TEST_CASE_GUIDE)

- Tests document behavior; automation supports judgment, not replacement of design review.
- **Map requirements → risk → test type**; use metadata headers (`@requirement`, `@risk`, `@tags`) on automated cases.
- When tests fail due to product defects, follow [docs/TEST_CASE_GUIDE.MD](./docs/TEST_CASE_GUIDE.MD) (*Bug Management During Test Implementation*): document bugs; do not change tests to match incorrect behavior until the defect is fixed.

### Implementation roadmap

Work is staged in **[Implementation Phases](#implementation-phases)** (0–4): harness, then authentication, MCQ CRUD, TEKS generation, and CI/regression. **Security tests are included in every phase** where they apply, not deferred to a single late gate.

### Current Status

| Area | Status |
|------|--------|
| Unit (Vitest) | 🚧 In progress — **62** tests in **4** files (`npm run test:run`); config: [`vitest.config.mjs`](./vitest.config.mjs) |
| Integration (Newman) | **✅** Newman **Stages 1–4** (harness, auth, MCQ, TEKS); `npm run test:integration` runs all four via [`scripts/run-integration.sh`](./scripts/run-integration.sh) (JUnit + HTML — [`README`](./test_suites/API_integration_tests/postman/README.md)). **🚧** [GitHub Actions CI](.github/workflows/ci.yml): job **`unit`** (`npm run test:run:ci`) then **`integration`** (`npm run test:integration` with `npm run dev:ci`) on push/PR to **`main`** / **`master`**. |
| UI (Playwright) | 🚧 **Stages 0–4 (partial)** — harness, smoke, auth fixture, **auth UI** ([`auth-login.spec.ts`](./test_suites/UI_tests/src/tests/auth-login.spec.ts), [`auth-signup.spec.ts`](./test_suites/UI_tests/src/tests/auth-signup.spec.ts)); **MCQ list** ([`mcq-list.spec.ts`](./test_suites/UI_tests/src/tests/mcq-list.spec.ts), [`mcq-list.page.ts`](./test_suites/UI_tests/src/pages/mcq-list.page.ts), [`create-mcq-via-api.ts`](./test_suites/UI_tests/src/helpers/create-mcq-via-api.ts)); **MCQ create/edit** ([`mcq-create-edit.spec.ts`](./test_suites/UI_tests/src/tests/mcq-create-edit.spec.ts), [`mcq-form.page.ts`](./test_suites/UI_tests/src/pages/mcq-form.page.ts)); **Next priorities** — TEKS UI with dialog on create (**⏳**), preview with answer submission (**⏳**), logout / session (**⏳**), CI smoke & regression packaging (**⏳**) |
| OWASP-aligned security checks | ⏳ Planned (partially covered by unit security cases) |

See [Living document — unit tests & documented behaviors](#living-document--unit-tests--documented-behaviors) for the authoritative unit inventory and behaviors asserted by tests, and [Integration harness (Newman)](#integration-harness-newman) for the Newman smoke harness and paths.

---

## Requirement IDs and Traceability

The PRDs do not define global `REQ-###` IDs. This plan uses **stable internal IDs** so every scenario can reference a requirement row.

| ID | Source document | Section / topic |
|----|-----------------|-----------------|
| **AUTH-001** | BASIC_AUTHENTICATION.md | Business: User Management (register, login, session, profile) |
| **AUTH-002** | BASIC_AUTHENTICATION.md | Security: Password hashing, session cookies, route protection, validation |
| **AUTH-003** | BASIC_AUTHENTICATION.md | API: `POST /api/auth/signup`, `POST /api/auth/login` (and related routes documented in implementation sections) |
| **AUTH-004** | BASIC_AUTHENTICATION.md | UI: `/signup`, `/login`; protected `/`, `/mcqs/*` |
| **MCQ-001** | MCQ_CRUD.md | Business: CRUD, preview, list/search/filter |
| **MCQ-002** | MCQ_CRUD.md | Data model: `mcqs`, `mcq_choices`, `mcq_attempts` behaviors as specified |
| **MCQ-003** | MCQ_CRUD.md | API: `GET/POST /api/mcqs`, `GET/PUT/DELETE /api/mcqs/[id]`, `POST /api/mcqs/[id]/attempts` |
| **MCQ-004** | MCQ_CRUD.md | UI: `/mcqs`, `/mcqs/create`, `/mcqs/[id]/edit`, `/mcqs/[id]/preview` |
| **MCQ-005** | MCQ_CRUD.md | Security: ownership, auth on APIs, input validation / sanitization (as stated) |
| **TEKS-001** | TEKS_ALIGNED_MCQ.md | TEKS dialog UX and cascading selects (Subject → Grade → Strand → Standard) |
| **TEKS-002** | TEKS_ALIGNED_MCQ.md | API: `POST` handler in `app/api/mcqs/generate-teks/route.ts` with request/response shapes |
| **TEKS-003** | TEKS_ALIGNED_MCQ.md | Schema: `lib/mcq-generation-schema.ts` and integration with `lib/teks.ts` |
| **TEKS-004** | TEKS_ALIGNED_MCQ.md | UI integration: `app/mcqs/create/page.tsx`, `components/teks-generation-dialog.tsx` |

---

## Testing Methodologies

### Test Pyramid (visual)

```
        ┌─────────────┐
        │ UI / E2E    │  Playwright — critical paths, smoke, selected OWASP UI checks
        ├─────────────┤
        │ Integration │  Postman + Newman — APIs, sessions, contracts
        ├─────────────┤
        │ Unit        │  Vitest — logic, validation, mocked IO
        └─────────────┘
```

### Risk-based testing

- **High risk**: Authentication, session boundaries, cross-user MCQ access, any path that mutates or exposes PII/password material, TEKS generation cost/availability.
- **Medium risk**: Validation edge cases, pagination/search, attempt recording correctness.
- **Lower risk**: Purely presentational UI that mirrors already-tested API contracts.

---

## Tools and Frameworks

### Unit — Vitest

- **Rules**: [`.cursor/rules/vitest-testing.mdc`](./.cursor/rules/vitest-testing.mdc)
- **Placement**: Unit tests under `test_suites/unit_tests/` mirroring `lib/` (per [TEST_CASE_GUIDE.MD](./docs/TEST_CASE_GUIDE.MD) and [vitest rule](./.cursor/rules/vitest-testing.mdc)); [`vitest.config.mjs`](./vitest.config.mjs) `include` targets `test_suites/unit_tests/**/*.test.ts`.
- **Scope**: Isolated logic; mock D1, OpenAI, and `fetch`; `beforeEach` → `vi.clearAllMocks()`.

### Integration — Postman + Newman

- **Rules**: [`.cursor/rules/APITesting-Postman.mdc`](./.cursor/rules/APITesting-Postman.mdc)
- **CLI**: **Newman** runs collections in CI (the project standard; sometimes referred to informally as “Postman CLI”).
- **Practices**: Schema assertions; verify **actual** response shapes against route handlers; handle boolean DB quirks; cookie jar vs manual `Cookie` header per Newman limitations; separate setup requests (no `pm.sendRequest` for blocking setup).

### UI — Playwright

- **Rules**: [`.cursor/rules/PlaywrightTesting.mdc`](./.cursor/rules/PlaywrightTesting.mdc) (see also [archived Selenium pointer](./.cursor/rules/SeleniumTesting.mdc) for legacy links)
- **Layout**: e.g. `test_suites/UI_tests/src/pages`, `test_suites/UI_tests/src/tests` (canonical structure in [PlaywrightTesting.mdc](./.cursor/rules/PlaywrightTesting.mdc)).
- **Locators**: `data-testid` > stable `id` > accessible attributes > CSS > XPath.

---

## OpenAI Live Calls Feature Flag

**Context**: Local secrets and model configuration live in [`.dev.vars`](../.dev.vars) at workspace root (e.g. `OPENAI_API_KEY`, `OPENAI_MODEL`). **Do not commit secrets**; tests must reference env var **names** only.

**Implementation** ( [`app/api/mcqs/generate-teks/route.ts`](./app/api/mcqs/generate-teks/route.ts); not yet in PRD text):

| Variable | Purpose |
|----------|---------|
| `OPENAI_LIVE_CALLS` (boolean string: `true` / other) | When **`true`**, `generate-teks` uses live OpenAI with `OPENAI_API_KEY` / `OPENAI_MODEL`. **Otherwise** (unset or any value other than `true`), the route returns a **deterministic mock** MCQ and does **not** call OpenAI — suitable for `npm run test:integration` without quota use. |

**Process**:

1. **Live TEKS proofing**: set `OPENAI_LIVE_CALLS=true` (e.g. in `.dev.vars`) with a valid API key.  
2. **Default automation**: omit the variable or set it to `false` so Newman Stage 4 receives the mock **200** response.

This flag **limits** reliance on the live API key while preserving an explicit switch for exploratory or regression checks.

---

## Test Conventions (from TEST_CASE_GUIDE)

- **Folders**: Unit tests under `test_suites/unit_tests/`; API integration under `test_suites/API_integration_tests/` (e.g. Postman/Newman); UI under `test_suites/UI_tests/` with feature subfolders.
- **Headers (YAML)** for automated cases:

```yaml
# ---
# test_type: unit | integration | ui
# module: auth | mcq | teks
# risk: low | medium | high
# requirement: AUTH-001
# assumptions: []
# success_criteria: []
# tags: [unit, smoke]
# ---
```

- **Tags**: `@unit`, `@integration`, `@ui`; risk `low` / `medium` / `high`.
- **UI case IDs**: `TC-{feature}-{nnn}` with Title, Type (`General UI` vs `Critical Workflow`), preconditions, steps, expected results, fail criteria (per TEST_CASE_GUIDE).

---

## Risk-Based Prioritization

| Risk area | Why | Primary layers |
|-----------|-----|----------------|
| Session and cookie security | Broken auth exposes all MCQ data | Unit (auth helpers) + Integration (login/signup/me/logout) + UI (redirects, protected routes) |
| IDOR / ownership on MCQs | User A must not update/delete User B’s MCQs | Integration + UI |
| Injection / abusive input on text fields | MCQ text and auth forms | Unit (validation) + Integration (malformed bodies) |
| TEKS/OpenAI path | External dependency, cost, flaky failures | Flag off + mocks for steady state; limited live runs with flag on |
| Attempt integrity | Wrong scoring or choice mapping breaks trust | Unit (`recordAttempt` logic) + Integration (POST attempts) |

---

## Coverage by Requirement

### AUTH-001 … AUTH-004 — [docs/BASIC_AUTHENTICATION.md](./docs/BASIC_AUTHENTICATION.md)

**Key user journeys**

1. Register → session established → redirect to MCQ area.  
2. Login → session established → redirect to MCQ area.  
3. Access protected route without session → redirected to login.  
4. Logout (where implemented) → subsequent protected access denied.

**APIs / data flows**

- `POST /api/auth/signup`, `POST /api/auth/login` — request/response per PRD; session cookie `Set-Cookie`.  
- Implementation files referenced in PRD: `app/api/auth/signup/route.ts`, `app/api/auth/login/route.ts`, `app/api/auth/logout/route.ts`, `app/api/auth/me/route.ts`, `middleware.ts`, `lib/auth.ts`, `lib/services/user-service.ts`.

**Unit (Vitest)**

- Password/session helpers in `lib/auth.ts` (success + failure paths).  
- User service validation and error handling with mocked D1 (`vi.mock` for `@/lib/d1-client` per vitest rule).

**Integration (Postman + Newman)**

- Signup: 200 + user shape; 409 duplicate email; 400 missing/invalid fields.  
- Login: 200 + cookie; 401 bad password; 400 missing fields.  
- Authenticated `GET /api/auth/me` with cookie; 401 without.  
- Logout clears session for subsequent calls.  
- Protected API behavior: e.g. MCQ endpoints return 401 without session.

**UI / E2E (Playwright)**

- Signup and login forms validation and happy paths.  
- Redirect from `/` and `/mcqs` when unauthenticated.  
- Session persistence across navigation (smoke).

---

### MCQ-001 … MCQ-005 — [docs/MCQ_CRUD.md](./docs/MCQ_CRUD.md)

**Key user journeys**

1. List MCQs with search/pagination → open create.  
2. Create MCQ (2–6 choices, exactly one correct) → appears in list.  
3. Edit own MCQ → changes persist.  
4. Delete with confirmation → removed.  
5. Preview → select choice → submit → correct/incorrect result and attempt recorded.

**APIs / data flows**

- `GET /api/mcqs` (query: `page`, `limit`, `search`, `created_by`).  
- `POST /api/mcqs`, `GET/PUT/DELETE /api/mcqs/[id]`, `POST /api/mcqs/[id]/attempts`.  
- Service: `lib/services/mcq-service.ts`; routes under `app/api/mcqs/`.

**Unit (Vitest)**

- MCQ validation: choice count, exactly one correct, character limits, ownership checks (mocked DB).

**Integration**

- Full CRUD cycle with one authenticated user; pagination and search.  
- Attempt POST: assert response shape per **implementation** (POST may differ from GET lists per TEST_CASE_GUIDE).  
- Cross-user: user B cannot mutate user A’s MCQ (404/403 as implemented).

**UI / E2E**

- Table actions: edit, delete, preview.  
- Form: add/remove choices, reorder (PRD mentions drag-and-drop; assert outcome via order or API if UI is flaky).  
- Preview flow end-to-end.

---

### TEKS-001 … TEKS-004 — [docs/TEKS_ALIGNED_MCQ.md](./docs/TEKS_ALIGNED_MCQ.md)

**Key user journeys**

1. Open “Generate with TEKS” from create MCQ → complete cascades → optional topic → Generate → populate form.  
2. Cancel/close dialog without side effects.  
3. Handle API error (network/validation) with visible feedback.

**APIs / data flows**

- `POST /api/mcqs/generate-teks` — body: `subject`, `grade_level`, `strand_name`, `standard_code`, `standard_description`, `topic_specifics`.  
- Response matches structured MCQ fields described in PRD.  
- Files: `app/api/mcqs/generate-teks/route.ts`, `lib/mcq-generation-schema.ts`, `lib/teks.ts`, `components/teks-generation-dialog.tsx`, `app/mcqs/create/page.tsx`.

**Unit**

- Zod schema acceptance/rejection; prompt helpers if extracted as pure functions (mock OpenAI).

**Integration**

- With `OPENAI_LIVE_CALLS=true`: one smoke call with minimal valid TEKS payload (manual or gated job).  
- With `OPENAI_LIVE_CALLS=false`: assert stable mock body matches schema.

**UI**

- Cascade enabling/disabling of dropdowns per selection.  
- Loading state while generating.  
- Error display on failure.

---

## Major End-to-End Test Scenarios

These scenarios are **browser-level critical workflows** (Playwright, per [`.cursor/rules/PlaywrightTesting.mdc`](./.cursor/rules/PlaywrightTesting.mdc)). Each maps to internal requirement IDs and PRD sections. When authoring executable cases, assign `TC-{feature}-{nnn}` and the YAML headers from [Test Conventions](#test-conventions-from-test_case_guide).

### Summary matrix

| E2E ID | Title | Smoke | Requirements |
|--------|--------|-------|--------------|
| **E2E-001** | Register new teacher and land on MCQ area | Yes | AUTH-001, AUTH-003, AUTH-004 |
| **E2E-002** | Log in and reach MCQ listing | Yes | AUTH-001, AUTH-003, AUTH-004 |
| **E2E-003** | Deep link to protected URL while logged out → auth gate | Yes | AUTH-002, AUTH-004 |
| **E2E-004** | Create MCQ manually and see it in the list | Yes | MCQ-001, MCQ-003, MCQ-004 |
| **E2E-005** | Edit existing MCQ and verify persisted changes | Yes | MCQ-001, MCQ-003, MCQ-004, MCQ-005 |
| **E2E-006** | Preview MCQ, submit answer, see result | Yes | MCQ-001, MCQ-002, MCQ-003, MCQ-004 |
| **E2E-007** | Delete MCQ after confirmation | Yes | MCQ-001, MCQ-003, MCQ-004 |
| **E2E-008** | List search and pagination (happy path) | Recommended | MCQ-001, MCQ-003, MCQ-004 |
| **E2E-009** | Generate with TEKS → form populated → save MCQ | Yes* | TEKS-001…004, MCQ-001, MCQ-003, MCQ-004 |
| **E2E-010** | Log out (or invalidate session) → protected routes inaccessible | Yes | AUTH-001, AUTH-002, AUTH-003, AUTH-004 |

\*For **E2E-009**, first proofing round: `OPENAI_LIVE_CALLS=true`; steady-state automation: `OPENAI_LIVE_CALLS=false` with mocked generation (see [OpenAI Live Calls Feature Flag](#openai-live-calls-feature-flag)).

---

### E2E-001 — Register new teacher and land on MCQ area

| Field | Content |
|--------|---------|
| **Requirements** | AUTH-001, AUTH-003, AUTH-004 — [BASIC_AUTHENTICATION.md](./docs/BASIC_AUTHENTICATION.md) (Registration Process, `/signup`, redirect to MCQ dashboard) |
| **PRD flow** | Registration form → client/server validation → user created → session cookie → redirect to MCQ management |
| **Preconditions** | No existing account for the test email; browser clean state ([TEST_CASE_GUIDE.MD](./docs/TEST_CASE_GUIDE.MD) — session isolation) |
| **Steps** | 1) Open `/signup`. 2) Fill first name, last name, email, password, confirm password (valid, ≥8 chars per PRD). 3) Submit. 4) Wait for navigation. |
| **Expected outcome** | Authenticated session; user reaches MCQ area (e.g. `/mcqs` per PRD); no inline validation errors on valid data. |
| **Fail if** | HTTP 4xx/5xx on signup without recovery message; no redirect; duplicate email does not surface expected conflict feedback. |
| **Files / routes** | `app/signup/page.tsx`, `components/signup-form.tsx`, `POST /api/auth/signup` |
| **Automation** | `test_suites/UI_tests/…`; per-test login not needed (starts logged out). |

---

### E2E-002 — Log in and reach MCQ listing

| Field | Content |
|--------|---------|
| **Requirements** | AUTH-001, AUTH-003, AUTH-004 |
| **Preconditions** | User exists (from E2E-001 data setup or seeded account). |
| **Steps** | 1) Open `/login`. 2) Enter email and password. 3) Submit. |
| **Expected outcome** | Redirect to MCQ listing; session cookie present; list or empty state loads. |
| **Fail if** | Valid credentials leave user on login; MCQ API calls return 401 for subsequent UI loads. |
| **Files / routes** | `app/login/page.tsx`, `components/login-form.tsx`, `POST /api/auth/login` |

---

### E2E-003 — Deep link to protected URL while logged out

| Field | Content |
|--------|---------|
| **Requirements** | AUTH-002, AUTH-004 — Route Protection (`/`, `/mcqs/*`) |
| **Preconditions** | Cookies/storage cleared; not logged in. |
| **Steps** | 1) Navigate directly to `/mcqs` or `/` (as protected per PRD). |
| **Expected outcome** | User is redirected or blocked from MCQ content until login (behavior per `middleware.ts`). |
| **Fail if** | MCQ table or authenticated content visible without login. |
| **Files / routes** | `middleware.ts`, `app/mcqs/page.tsx` |

---

### E2E-004 — Create MCQ manually and see it in the list

| Field | Content |
|--------|---------|
| **Requirements** | MCQ-001, MCQ-003, MCQ-004 — Create flow, `POST /api/mcqs`, `/mcqs/create` |
| **Preconditions** | Logged-in user (E2E-002 or `beforeAll` login per Playwright testing rule for non-auth tests). |
| **Steps** | 1) Go to `/mcqs/create`. 2) Enter title, question, optional description within limits. 3) Add 2–6 choices; mark exactly one correct. 4) Submit/save. 5) Open `/mcqs`. |
| **Expected outcome** | New MCQ appears in table; title/question align with input. |
| **Fail if** | Save errors without message; MCQ missing from list; wrong choice marked correct in preview/API. |
| **Files / routes** | `app/mcqs/create/page.tsx`, `components/mcq-form.tsx`, `POST /api/mcqs` |

---

### E2E-005 — Edit existing MCQ and verify persisted changes

| Field | Content |
|--------|---------|
| **Requirements** | MCQ-001, MCQ-003, MCQ-004, MCQ-005 — ownership, `PUT /api/mcqs/[id]` |
| **Preconditions** | MCQ owned by current user exists (from E2E-004 or seed). |
| **Steps** | 1) From list, open Edit for that MCQ. 2) Change title or question text. 3) Save. 4) Re-open edit or list and confirm. |
| **Expected outcome** | Updated fields persist after reload. |
| **Fail if** | 404/403 for owner; changes lost on refresh. |
| **Files / routes** | `app/mcqs/[id]/edit/page.tsx`, `PUT /api/mcqs/[id]` |

---

### E2E-006 — Preview MCQ, submit answer, see result

| Field | Content |
|--------|---------|
| **Requirements** | MCQ-001, MCQ-002, MCQ-003, MCQ-004 — preview, `POST /api/mcqs/[id]/attempts` |
| **Preconditions** | Logged in; MCQ with known correct choice exists. |
| **Steps** | 1) From list, open Preview. 2) Select one choice. 3) Submit. |
| **Expected outcome** | UI shows correct/incorrect per attempt; aligns with PRD preview behavior and API response shape. |
| **Fail if** | Submit fails with 5xx; result contradicts selected vs correct choice; no user-visible outcome. |
| **Files / routes** | `app/mcqs/[id]/preview/page.tsx`, `POST /api/mcqs/[id]/attempts` |

---

### E2E-007 — Delete MCQ after confirmation

| Field | Content |
|--------|---------|
| **Requirements** | MCQ-001, MCQ-003, MCQ-004 — delete with confirmation, `DELETE /api/mcqs/[id]` |
| **Preconditions** | User-owned MCQ exists. |
| **Steps** | 1) From list actions, choose Delete. 2) Confirm in browser dialog (per PRD). 3) Refresh or wait for list update. |
| **Expected outcome** | MCQ removed from list; subsequent GET returns not found for that id. |
| **Fail if** | MCQ still listed; delete without confirmation (if PRD requires it). |
| **Files / routes** | `app/mcqs/page.tsx`, `DELETE /api/mcqs/[id]` |

---

### E2E-008 — List search and pagination (happy path)

| Field | Content |
|--------|---------|
| **Requirements** | MCQ-001, MCQ-003, MCQ-004 — `GET /api/mcqs` query params `search`, `page`, `limit` |
| **Preconditions** | Multiple MCQs exist (unique title prefix for test data). |
| **Steps** | 1) Open `/mcqs`. 2) Enter search string matching one title. 3) Clear and exercise next/previous page when the dataset spans multiple pages. |
| **Expected outcome** | Table filters and pages per UI controls; results consistent with visible totals. |
| **Fail if** | Search returns unrelated rows; pagination breaks or shows wrong page. |
| **Files / routes** | `app/mcqs/page.tsx`, `GET /api/mcqs` |

---

### E2E-009 — Generate with TEKS → form populated → save MCQ

| Field | Content |
|--------|---------|
| **Requirements** | TEKS-001…004, MCQ-001, MCQ-003, MCQ-004 — dialog, `POST /api/mcqs/generate-teks`, create form |
| **Preconditions** | Logged in on `/mcqs/create`; `OPENAI_LIVE_CALLS` per phase (see summary matrix). |
| **Steps** | 1) Open “Generate with TEKS” (PRD: top right). 2) Select Subject → Grade → Strand → Standard. 3) Optional topic/specifics. 4) Generate; wait for completion. 5) Confirm form fields populated. 6) Save MCQ. 7) Verify on list. |
| **Expected outcome** | Generated content matches schema fields (title, description, question, four choices with one correct); MCQ persists. |
| **Fail if** | With flag off, real OpenAI invoked; with flag on for proofing, generation errors not shown; saved MCQ violates validation. |
| **Files / routes** | `components/teks-generation-dialog.tsx`, `app/mcqs/create/page.tsx`, `app/api/mcqs/generate-teks/route.ts` |

---

### E2E-010 — Log out → protected routes inaccessible

| Field | Content |
|--------|---------|
| **Requirements** | AUTH-001, AUTH-002, AUTH-003, AUTH-004 — `POST /api/auth/logout` (per PRD implementation section), session cleared |
| **Preconditions** | User logged in. |
| **Steps** | 1) Invoke logout from UI (if exposed) or call logout API then clear client state per test strategy. 2) Navigate to `/mcqs`. |
| **Expected outcome** | Same class of protection as E2E-003 (no authenticated MCQ management without login). |
| **Fail if** | Full MCQ management still available after logout. |
| **Files / routes** | `app/api/auth/logout/route.ts`, `middleware.ts` |

**ASSUMPTION**: If the product UI does not expose a logout control, automate via documented API + storage clear (per [TEST_CASE_GUIDE.MD](./docs/TEST_CASE_GUIDE.MD) session strategy) and record the approach in the test file comment.

---

### Cross-scenario ordering (recommended)

1. **Smoke pack (CI nightly / release)**: E2E-002 → E2E-003 → E2E-004 → E2E-006 → E2E-010 (minimal path).  
2. **Full regression**: Add E2E-001, E2E-005, E2E-007, E2E-008, E2E-009.  
3. **Parallelization**: Use unique emails and MCQ title prefixes per worker to avoid clashes while cleanup is deferred.

---

## Implementation Phases

**Unit test rollout detail**: See [Unit Test Implementation Plan](#unit-test-implementation-plan) (Phases U-0…U-5, Plan → Review → Approve → Test per chunk).

Phases follow [docs/TEST_PLAN_TEMPLATE.md](./docs/TEST_PLAN_TEMPLATE.md) (*Implementation Phases*) and align with the test pyramid: **unit first**, then **integration (Postman + Newman)**, then **UI/E2E (Playwright)**. Each phase lists **security testing** tied to [OWASP WSTG](https://owasp.org/www-project-web-security-testing-guide/) themes (versioned IDs such as `WSTG-v42-*` when documenting cases). Status uses: ✅ complete · 🚧 in progress · ⏳ planned · ❌ blocked.

### Phase overview

| Phase | Focus | Requirements | Primary E2E refs |
|-------|--------|--------------|------------------|
| **0** | Harness, env, conventions | All | — |
| **1** | Authentication | AUTH-001…004 | E2E-001, E2E-002, E2E-003, E2E-010 |
| **2** | MCQ CRUD + preview | MCQ-001…005 | E2E-004…E2E-008 |
| **3** | TEKS generation + flag | TEKS-001…004 | E2E-009 |
| **4** | Consolidation, CI, regression | All | Full smoke / regression packs |

---

### Phase 0 — Test harness and guardrails

**Objective**: Make automation repeatable before feature suites land.

**Status**: 🚧 In progress — Vitest + Newman harness pieces landed; **Playwright Stage 0** (config, `npm run test:playwright` smoke) **✅**; broader Phase 0 guardrails / CI wiring for Playwright **optional / TBD**.

**Tasks**

1. Vitest project wiring (`test_suites/unit_tests/**/*.test.ts` mirroring `lib/`), baseline npm script(s).  
2. **✅ Done (Newman slice)**: Postman environment (`baseUrl`, `sessionCookieName`, `sessionCookieValue`); local env file; `npm run test:integration` ([`scripts/run-integration.sh`](./scripts/run-integration.sh): Newman + **cli** / **junit** / **htmlextra**); harness collection smoke: `GET /api/auth/me` unauthenticated → **401**; paths under [`test_suites/API_integration_tests/postman/`](./test_suites/API_integration_tests/postman/README.md); cookie-jar patterns documented in README per [APITesting-Postman.mdc](./.cursor/rules/APITesting-Postman.mdc). **`npm run test:run:ci`** emits Vitest JUnit to `test_suites/reports/vitest-junit.xml`. [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs **unit → integration**.  
3. Playwright config and folder layout under `test_suites/UI_tests/` per [PlaywrightTesting.mdc](./.cursor/rules/PlaywrightTesting.mdc).  
4. Document test data prefixes and deferred cleanup policy (see [Test Data and Cleanup Policy](#test-data-and-cleanup-policy)).

**Security testing in this phase**

| Theme | WSTG (v4.2) | Actions |
|--------|-------------|---------|
| Secrets & config | Information gathering / deployment hygiene | No `OPENAI_API_KEY` or `SESSION_SECRET` in collections, reports, or screenshots; `.dev.vars` / CI secrets only; cookie jar files gitignored. |
| Tooling safety | Error handling (general) | Fail builds on leaked patterns in test artifacts where feasible (optional grep in CI). |

**Exit criteria**: Empty or smoke unit run passes locally; Newman runs against a **running** app (`npm run test:integration` — **requires** `npm run dev` / `npm run dev:ci` or equivalent so `{{baseUrl}}` responds; CI uses `dev:ci`). **JUnit**: `test_suites/reports/vitest-junit.xml` (Vitest, `test:run:ci`); `test_suites/API_integration_tests/postman/reports/newman-{harness,auth,mcq,teks}-junit.xml`. **HTML** (htmlextra): `newman-{harness,auth,mcq,teks}.html` in the same `reports/` folder. All generated reports **gitignored**. **Playwright**: `npm run test:playwright` runs smoke against `dev:ci` (see [`test_suites/UI_tests/README.md`](./test_suites/UI_tests/README.md)); HTML/JUnit under `test_suites/UI_tests/` (gitignored).

---

### Phase 1 — Authentication

**Objective**: Cover registration, login, session, logout/me, and route protection per [BASIC_AUTHENTICATION.md](./docs/BASIC_AUTHENTICATION.md).

**Status**: 🚧 In progress — **Newman auth API suite** delivered ([`quizmaker-auth.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-auth.postman_collection.json)); UI/E2E still ⏳.

**Functional deliverables**

| Layer | Deliverables |
|--------|--------------|
| **Unit** | `lib/auth.ts` (hash/verify, sign/verify session, cookie helpers); `lib/services/user-service.ts` with mocked D1. |
| **Integration** | **✅ Postman**: signup/login/logout/me; 400/401/409; `GET /api/mcqs` without session → 401; unique email per run. Cookie jar between requests; `disableCookies` where unauthenticated behavior is required. |
| **UI / E2E** | E2E-001, E2E-002, E2E-003, E2E-010; signup/login forms and redirects. |

**Security testing in this phase**

| Theme | WSTG (v4.2 style) | Tests |
|--------|-------------------|--------|
| Authentication | `WSTG-v42-ATHN-0x` (testing authentication) | Invalid credentials → 401; duplicate signup → 409; missing fields → 400. |
| Session management | `WSTG-v42-SESS-0x` | Session cookie present after login; protected `GET /api/mcqs` (or equivalent) **401/redirect** without cookie; logout (or invalidation) ends access. |
| Information disclosure | WSTG v42 — API and error-handling scenarios (see [stable v42](https://owasp.org/www-project-web-security-testing-guide/v42/) TOC) | Error bodies do not expose stack traces or internal IDs beyond what PRD allows. |
| Client-side | `WSTG-v42-ATHN-0x` (UI) | E2E-003: direct navigation to `/mcqs` unauthenticated → gate. |

**Exit criteria**: Auth integration collection green in Newman; core auth unit tests green; smoke E2E auth paths pass.

---

### Phase 2 — MCQ CRUD, listing, preview, attempts

**Objective**: Cover MCQ lifecycle and ownership per [MCQ_CRUD.md](./docs/MCQ_CRUD.md).

**Status**: 🚧 In progress — **Newman MCQ API suite** delivered ([`quizmaker-mcq.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-mcq.postman_collection.json)); Playwright **MCQ list** and **create/edit forms** ([`mcq-list.spec.ts`](./test_suites/UI_tests/src/tests/mcq-list.spec.ts), [`mcq-create-edit.spec.ts`](./test_suites/UI_tests/src/tests/mcq-create-edit.spec.ts)); full preview/attempts UI/E2E still ⏳.

**Dependencies**: Phase 1 complete (authenticated sessions for APIs and UI).

**Functional deliverables**

| Layer | Deliverables |
|--------|--------------|
| **Unit** | `lib/services/mcq-service.ts` — validation, ownership branches, attempt logic (mocked D1). |
| **Integration** | **✅ Postman (Stage 3)**: `GET/POST /api/mcqs`; `GET/PUT/DELETE /api/mcqs/[id]`; `POST/GET .../attempts`; unauthenticated **401**; pagination/search; validation **400**; cross-user **PUT/DELETE** → **404**; owner delete **204**. |
| **UI / E2E** | E2E-004 through E2E-008 (create, edit, preview/submit, delete, search/pagination). |

**Security testing in this phase**

| Theme | WSTG (v4.2 style) | Tests |
|--------|-------------------|--------|
| Authorization / IDOR | `WSTG-v42-ATHZ-0x` | User B cannot `GET/PUT/DELETE` user A’s `mcq` id (expect 404/403 as implemented); attempts use only choices belonging to the MCQ. |
| Broken authentication (API) | `WSTG-v42-ATHN-0x` | All MCQ mutations and sensitive reads return **401** without session (`disableCookies` on relevant Newman requests). |
| Input validation | `WSTG-v42-INPV-0x` | Oversized titles/questions, wrong choice counts, zero or multiple `is_correct`, malformed JSON → stable **400** responses. |
| Injection (app-specific) | `WSTG-v42-INPV-0x` | Representative payloads in text fields (e.g. quotes, HTML-like strings) stored and returned without breaking integrity; no SQL error leakage (D1/prepared statements). |

**Exit criteria**: MCQ Postman collection green; MCQ service unit tests green; E2E-004…E2E-008 pass on staging.

---

### Phase 3 — TEKS-aligned generation

**Objective**: Cover TEKS dialog, `POST /api/mcqs/generate-teks`, schema, and create-page integration per [TEKS_ALIGNED_MCQ.md](./docs/TEKS_ALIGNED_MCQ.md).

**Status**: 🚧 In progress — **Newman TEKS API suite** delivered ([`quizmaker-teks.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-teks.postman_collection.json)); route enforces **401** without session; **`OPENAI_LIVE_CALLS`** — live OpenAI only when env is **`true`**, otherwise deterministic mock (see [`app/api/mcqs/generate-teks/route.ts`](./app/api/mcqs/generate-teks/route.ts)). UI/E2E still ⏳.

**Dependencies**: Phase 1–2 complete (authenticated user; save MCQ after generation).

**Functional deliverables**

| Layer | Deliverables |
|--------|--------------|
| **Unit** | `lib/mcq-generation-schema.ts` (and request schema if separate) — valid/invalid payloads; mock `generateObject` / OpenAI client. |
| **Integration** | **✅ Postman (Stage 4)**: `POST /api/mcqs/generate-teks` — **401** without session; **400** (Zod + `validateTeksRequest`); **200** with valid body when **`OPENAI_LIVE_CALLS` is not `true`** (mock). Set **`OPENAI_LIVE_CALLS=true`** for live OpenAI proofing. |
| **UI / E2E** | E2E-009 — cascades, loading/error states, populate form, save. |

**Security testing in this phase**

| Theme | WSTG (v4.2 style) | Tests |
|--------|-------------------|--------|
| Authentication | `WSTG-v42-ATHN-0x` | Generate endpoint **401** without session. |
| Input validation | `WSTG-v42-INPV-0x` | Missing/invalid TEKS fields, empty `standard_code`, absurd `topic_specifics` length → **400** / schema error handling per implementation. |
| Server-side secrets | `WSTG-v42-ATHN-0x` / *crypto* | Responses and UI must **not** echo `OPENAI_API_KEY`; unit tests do not log secrets. |
| Abuse / cost | *operational* (PRD mentions rate limiting) | With `OPENAI_LIVE_CALLS=false`, confirm **no** outbound OpenAI call (mock only); if rate limiting is implemented later, add corresponding cases. |

**Exit criteria**: Generate-teks integration tests stable with flag off; E2E-009 proofed with flag on once, then default automation to flag off.

---

### Phase 4 — Consolidation, CI, and regression

**Objective**: Wire suites into CI, define smoke vs full regression, and keep security checks from Phases 1–3 from regressing.

**Status**: 🚧 In progress — GitHub Actions [**`.github/workflows/ci.yml`**](./.github/workflows/ci.yml) runs **`unit`** (`npm run test:run:ci`) then **`integration`** (`needs: unit`; Newman against `npm run dev:ci`). Uploads artifacts **vitest-junit**, **newman-reports** (XML + HTML only — no `.dev.vars`, API keys, or cookie jars). **⏳** Smoke E2E pack, full regression E2E-001…E2E-010, and scheduled security regression bundle **not** complete.

**Tasks**

1. **✅** Pipeline order **unit → integration** (Newman) in CI; **⏳** UI (nightly or gated).  
2. **✅** JUnit + HTML paths for Vitest and Newman per [CI/CD and Reporting](#cicd-and-reporting); **⏳** broader publish/nightly policy per team.  
3. **Smoke**: E2E pack from [Cross-scenario ordering](#cross-scenario-ordering-recommended).  
4. **Regression**: Full E2E-001…E2E-010 where applicable.  
5. **Security regression bundle** (automated subset): re-run critical Newman checks (no-auth MCQ + generate-teks, IDOR, invalid JSON) on each integration stage; re-run E2E-003 and E2E-010 on UI stage.

**Security testing in this phase**

| Theme | Actions |
|--------|---------|
| Continuous authZ/authN | Fail pipeline if unauthenticated MCQ or generate-teks ever returns success. |
| Session | E2E-010 (or API equivalent) on schedule to catch logout/middleware regressions. |
| WSTG breadth | Deeper manual WSTG walk-throughs optional; automated suite remains subset (see [Coverage gaps](#coverage-gaps-explicit)). |

**Exit criteria**: CI runs defined suites on merge or nightly; failing security regression tests block deploy per team policy.

---

## Unit Test Implementation Plan

This section is the **approved** rollout for **Vitest unit tests only**. It deepens the **Unit** rows in [Implementation Phases](#implementation-phases) without duplicating Postman/Newman or Playwright work. Rules: [`.cursor/rules/vitest-testing.mdc`](./.cursor/rules/vitest-testing.mdc).

### Scope and principles

| Principle | Application |
|-----------|-------------|
| **Depth over breadth** | Finish one **module** (or one **behavior cluster** within it) before opening the next file or layer. |
| **No forward dependencies** | Later phases do not assume integration tests, E2E, or full sibling-module coverage—only that **prior unit phases** are complete. |
| **No overlap** | Each phase owns distinct files/behaviors; no duplicate ownership of the same assertions across phases. |
| **Execution cycle** | For every **chunk**: **Plan → Review → Approve → Test** before starting the next chunk. |

**Chunk**: A small, reviewable unit of work (often one `describe` block or one exported function’s tests) that ends with a **testable checkpoint**.

### Global execution cycle (every chunk)

1. **Plan** — List behaviors under test, inputs, mocks, and explicit non-goals (what this chunk will *not* test).  
2. **Review** — Align with [docs/BASIC_AUTHENTICATION.md](./docs/BASIC_AUTHENTICATION.md), [docs/MCQ_CRUD.md](./docs/MCQ_CRUD.md), or [docs/TEKS_ALIGNED_MCQ.md](./docs/TEKS_ALIGNED_MCQ.md) as applicable; confirm no reliance on future phases.  
3. **Approve** — Stakeholder sign-off on the plan for that chunk.  
4. **Test** — Implement tests; run Vitest for the touched pattern; treat failing tests as spec vs implementation per [docs/TEST_CASE_GUIDE.MD](./docs/TEST_CASE_GUIDE.MD).  

**Testable checkpoint** (minimum): `npx vitest run <path-or-pattern>` exits **0** with meaningful assertions (no `expect(true).toBe(true)`).

### Explicitly out of scope for this plan

- Postman collections, Newman, cookie jars  
- Playwright / E2E  
- Direct tests of `app/api/**/route.ts` (integration phase)  
- Component tests for `signup-form`, `mcq-form`, `teks-generation-dialog` unless a separate **U-6 components** phase is approved later  

---

### Phase U-0 — Vitest harness only

**Responsibility**: Tooling so `test_suites/unit_tests/**/*.test.ts` can run. **Out of scope**: Postman, Newman, UI/E2E automation (Playwright), real D1, real OpenAI.

| Order | To-do | Testable checkpoint |
|-------|--------|----------------------|
| U-0.1 | Add Vitest (add `@testing-library/react` only when a **later** phase tests components—**do not** add component tests in U-0). | `package.json` includes a `vitest` script; `vitest run` completes. |
| U-0.2 | Add Vitest config aligned with Next/TypeScript path aliases (`@/` as used by source under test). **Note**: this repo uses [`vitest.config.mjs`](./vitest.config.mjs) (ESM) for compatibility with Vitest 4 / Vite 7 on supported Node versions. | A sanity import of a trivial `@/` module passes, or the first real test file from U-1 satisfies this; remove any throwaway file after U-1 if used. |
| U-0.3 | Document unit layout (`test_suites/unit_tests/` mirrors `lib/`), `beforeEach(() => vi.clearAllMocks())`. | Review checkpoint (README or team doc). |

**Phase exit**: One intentional passing test that proves path aliases; command documented for local/CI.

---

### Phase U-1 — `lib/auth.ts` (complete before user-service)

**Responsibility**: Behavior exported from `lib/auth.ts` (password hashing/verify, session sign/verify, helpers that do not need D1). **Out of scope**: HTTP routes, real cookie `Set-Cookie` on `NextResponse`, `user-service`, MCQ.

Each row is a **chunk** (Plan → Review → Approve → Test).

| Order | Chunk focus | Behaviors (adjust to actual exports) | Testable checkpoint |
|-------|-------------|--------------------------------------|---------------------|
| U-1.1 | Password hashing | `hashPassword` output expectations (non-empty; differs per call if salted); `verifyPassword` true/false | `vitest run` for auth password `describe` passes |
| U-1.2 | Password edge cases | Empty password, wrong hash format, minimum length **if enforced in this layer** (else document and skip) | Password `describe` complete |
| U-1.3 | Session sign/verify | Valid round-trip; tampered signature fails; expired payload fails per implementation | Session `describe` passes |
| U-1.4 | Session edge cases | Malformed token, wrong encoding, missing fields | All `lib/auth` unit tests green |

**Security-oriented unit checks**: Verify password verification uses documented constant-time API where applicable; verify session verification rejects garbage without unhandled throws.

**Phase exit**: `vitest run` for `lib/auth` tests green; mock D1 only if `auth.ts` imports it—do not test `user-service` here.

---

### Phase U-2 — `lib/services/user-service.ts` only

**Responsibility**: Service logic via mocked `d1-client` (`executeQuery`, `executeQueryFirst`, `executeMutation`, `executeBatch` per [vitest-testing.mdc](./.cursor/rules/vitest-testing.mdc)). **Out of scope**: API routes, re-testing all of `lib/auth.ts`, any `mcq-service` methods.

| Order | Chunk focus | To-do | Testable checkpoint |
|-------|-------------|--------|----------------------|
| U-2.1 | Mock setup | `vi.mock('@/lib/d1-client')`; `beforeEach` clears mocks | `user-service` test file runs green |
| U-2.2 | Read paths | `getUserByEmail` / `emailExists` (or equivalents): found, not found, DB error | `describe` green |
| U-2.3 | Write path | `createUser`: success shape; duplicate email if detectable at service layer | `describe` green |
| U-2.4 | Error propagation | Null/throw behavior matches **actual** implementation on DB failure | All user-service tests green |

**Phase exit**: No MCQ imports in these tests.

---

### Phase U-3 — `lib/services/mcq-service.ts` (one vertical slice at a time)

**Responsibility**: Validation, ownership, attempt logic with mocked D1. **Out of scope**: HTTP status codes, UI, TEKS/OpenAI, asserting `user-service` internals (use mock return data only).

| Order | Chunk focus | To-do | Testable checkpoint |
|-------|-------------|--------|----------------------|
| U-3.1 | Mock + fixtures | Mock `d1-client`; small factories for MCQ/choice row shapes | Mock smoke passes |
| U-3.2 | Create / validation | Happy path 2–6 choices, exactly one correct; failures: 0 or 2+ correct, choice count bounds, empty choice text, title/question rules | Create `describe` green |
| U-3.3 | Read + ownership | `getMCQById` / list helpers: owner vs non-owner per implementation | `describe` green |
| U-3.4 | Update + delete | Wrong owner; not found; success paths | `describe` green |
| U-3.5 | Attempts | `recordAttempt`: valid choice; choice not on MCQ; `is_correct` vs selected/correct | `describe` green |

**Security-oriented unit checks**: Non-owner cannot mutate; invalid `selected_choice_id` does not persist an attempt.

**Phase exit**: No `generate-teks` or OpenAI in these tests.

---

### Phase U-4 — `lib/mcq-generation-schema.ts` (and TEKS request schema in `lib/` if present)

**Responsibility**: Zod parse success/failure; no network, no route handlers. **Out of scope**: `generate-teks` route, dialog components, `mcq-service` CRUD (U-3).

| Order | Chunk focus | To-do | Testable checkpoint |
|-------|-------------|--------|----------------------|
| U-4.1 | MCQ generation output schema | Valid object passes; missing `question` fails; wrong choice count; multiple `is_correct` per schema | Schema tests green |
| U-4.2 | TEKS request schema | If `TeksGenerationRequestSchema` (or similar) lives under `lib/`, required fields and invalid shapes | Green or **N/A** documented in review |
| U-4.2b | Zod vs `validateTeksRequest` | Document split: whitespace-only strings may pass Zod `min(1)` but fail `validateTeksRequest` — see [Living document](#living-document--unit-tests--documented-behaviors) | Cases in [`test_suites/unit_tests/lib/mcq-generation-schema.test.ts`](./test_suites/unit_tests/lib/mcq-generation-schema.test.ts) green |
| U-4.3 | Pure helpers only | If `validateGeneratedMCQ` or prompt builders are pure and in `lib/`, test them; do not add React component tests here | Green or N/A |

**Security-oriented unit checks**: Oversize strings rejected if schema enforces max length; invalid types rejected.

**Phase exit**: No OpenAI SDK calls in tests.

---

### Phase U-5 — Unit suite consolidation

**Responsibility**: Running and gating **unit** tests only. **Out of scope**: New domains; Newman/Playwright.

| Order | To-do | Testable checkpoint |
|-------|--------|----------------------|
| U-5.1 | Single command runs full unit suite (`vitest run`) | Exit code 0 locally |
| U-5.2 | Wire `npm test` or `npm run test:unit` in CI for unit only | Pipeline step passes when enabled |
| U-5.3 | Coverage threshold | Optional team agreement; otherwise skip |

**Phase exit**: “Unit complete” = U-0…U-4 green under U-5.1.

---

### Traceability (internal requirement IDs)

| Phase | Requirement IDs |
|-------|-----------------|
| U-1 | AUTH-002, AUTH-003 |
| U-2 | AUTH-001, AUTH-003 |
| U-3 | MCQ-001…MCQ-005 |
| U-4 | TEKS-002, TEKS-003 |

---

## Living document — unit tests & documented behaviors

This section records **what automated tests currently prove** (unit and integration, where applicable) and **non-obvious product behaviors** those tests encode. Update it whenever Vitest files, Newman collections, or expectations change.

### Integration harness (Newman)

**Command**: `npm run test:integration` (from repo root; **bash** [`scripts/run-integration.sh`](./scripts/run-integration.sh)). **Prerequisite**: application reachable at `baseUrl` (default `http://127.0.0.1:3000`), e.g. `npm run dev` or `npm run dev:ci` (CI).

| Artifact | Purpose |
|----------|---------|
| [`test_suites/API_integration_tests/postman/collections/quizmaker-harness.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-harness.postman_collection.json) | Stage 1: **Harness** → **Smoke — GET /api/auth/me (unauthenticated)** — **401** + JSON `error`. |
| [`test_suites/API_integration_tests/postman/collections/quizmaker-auth.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-auth.postman_collection.json) | Stage 2: signup (201/400/409), `me`, logout, login (200/400/401), `GET /api/mcqs` without session (**401**). |
| [`test_suites/API_integration_tests/postman/collections/quizmaker-mcq.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-mcq.postman_collection.json) | Stage 3: MCQ list/search/pagination, CRUD, attempts, cross-user **PUT/DELETE**; self-contained users A/B via collection variables. |
| [`test_suites/API_integration_tests/postman/collections/quizmaker-teks.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-teks.postman_collection.json) | Stage 4: `generate-teks` — **401**, **400** (Zod empty body + whitespace `topic_specifics`), **200** mock path. |
| [`test_suites/API_integration_tests/postman/environments/local.postman_environment.json`](./test_suites/API_integration_tests/postman/environments/local.postman_environment.json) | `baseUrl`, `sessionCookieName` (`quizmaker-session`), `sessionCookieValue` (placeholder). |
| `test_suites/reports/vitest-junit.xml` | Vitest JUnit from **`npm run test:run:ci`** (generated; gitignored). |
| `test_suites/API_integration_tests/postman/reports/newman-{harness,auth,mcq,teks}-junit.xml` | Newman JUnit (one file per collection; gitignored). |
| `test_suites/API_integration_tests/postman/reports/newman-{harness,auth,mcq,teks}.html` | Newman **htmlextra** HTML (one file per collection; gitignored). |

**Last recorded**: **Aggregate Newman** (Stages 1–4): **46** requests, **85** assertions. Per collection: harness — 1 request, 2 assertions; auth — 16 requests, 31 assertions; MCQ — 24 requests, 42 assertions; TEKS — 5 requests, 10 assertions.

### Authentication API collection (Newman) — review notes

Review notes for Stage 2 [`quizmaker-auth.postman_collection.json`](./test_suites/API_integration_tests/postman/collections/quizmaker-auth.postman_collection.json): **coverage gaps** the suite does not exercise, and **security-relevant observations** from a static review (not a substitute for WSTG walk-throughs or browser-level checks).

**Coverage gaps (integration)**

- No cases for **malformed / non-JSON** bodies or **wrong / missing `Content-Type`** on `POST` signup/login (implementation-dependent outcomes).  
- No assertions on **`Set-Cookie`**, cookie **name**, or **attributes** (HttpOnly, Secure, SameSite); Newman rarely validates these.  
- No explicit checks that JSON bodies **never** include **password** or **password hash** (only implied by happy-path `user` shape checks).  
- No **injection-style** or **boundary** strings in signup fields (e.g. length limits, HTML-like content) beyond the cases already in the collection.  
- **Rate limiting**, **lockout**, and similar controls — out of scope unless implemented in routes.  
- **`POST /api/auth/logout` without an existing session** not explicitly covered.  
- **Authorization beyond auth APIs** (e.g. MCQ ownership) is only touched via unauthenticated **`GET /api/mcqs`**; fuller MCQ coverage is deferred to the MCQ integration collection.

**Security-relevant observations**

- Login returns the **same** generic **`Invalid credentials`** message for **wrong password** and **unknown email**, which aligns with common **anti–account-enumeration** practice; the suite asserts that behavior.  
- **`disableCookies`** is used where **unauthenticated** behavior must be guaranteed (`GET /api/auth/me`, `GET /api/mcqs`), reducing false passes from Newman’s cookie jar.  
- **Strict matching** on `error` / `message` strings aids **regression** detection but can break on copy or **i18n** changes—maintenance tradeoff.  
- **Cookie flags**, **CSRF**, and **cookie-theft** resistance are **not** validated in Newman; treat **browser/E2E**, **manual WSTG**, or **specialized tooling** as complementary where required.

---

### TEKS generate request: `TeksGenerationRequestSchema` vs `validateTeksRequest`

| Layer | Behavior |
|--------|-----------|
| **Zod** (`TeksGenerationRequestSchema` in [`lib/mcq-generation-schema.ts`](./lib/mcq-generation-schema.ts)) | `z.string().min(1)` treats **whitespace-only** strings as non-empty (e.g. `"   "` has length 3), so **`.parse()` succeeds**. |
| **Helper** (`validateTeksRequest` in the same file) | Uses **trim**-style checks; whitespace-only `topic_specifics` (and other fields) produce **non-empty error lists**. |
| **API** ([`app/api/mcqs/generate-teks/route.ts`](./app/api/mcqs/generate-teks/route.ts)) | Runs **Zod parse first**, then **`validateTeksRequest`**; invalid trimmed content can still yield **400** with `details` after a successful parse. |

**Why it matters for testing**: Integration cases must not assume that “passed Zod” implies “passed all server validation.” Unit tests document the split explicitly.

**Vitest coverage (file [`test_suites/unit_tests/lib/mcq-generation-schema.test.ts`](./test_suites/unit_tests/lib/mcq-generation-schema.test.ts))**:

| Test case (title) | What it asserts |
|-------------------|-----------------|
| `TeksGenerationRequestSchema` → *Zod accepts whitespace-only topic_specifics (min(1) counts spaces); validateTeksRequest rejects* | Same body: `parse` does not throw; `validateTeksRequest` returns errors. |
| `validateTeksRequest` → *rejects whitespace-only topic_specifics* | Dedicated check on `topic_specifics: "   "`. |
| `validateTeksRequest` → *returns errors for blank fields* | e.g. `subject: "  "` after trim semantics. |

---

### Unit test inventory (Vitest)

**Command**: `npm run test:run` (from repo root). **Last recorded count**: 62 tests, 4 files (update when suite changes).

| File | Tests (approx.) | Primary focus | Requirement IDs |
|------|-----------------|---------------|-----------------|
| [`test_suites/unit_tests/lib/auth.test.ts`](./test_suites/unit_tests/lib/auth.test.ts) | 13 | `hashPassword` / `verifyPassword`; `signSession` / `verifySession`; cookie-backed session helpers (`next/headers` mocked) | AUTH-002, AUTH-003 |
| [`test_suites/unit_tests/lib/services/user-service.test.ts`](./test_suites/unit_tests/lib/services/user-service.test.ts) | 13 | `UserService` CRUD-style methods with mocked `@/lib/d1-client` | AUTH-001, AUTH-003 |
| [`test_suites/unit_tests/lib/services/mcq-service.test.ts`](./test_suites/unit_tests/lib/services/mcq-service.test.ts) | 20 | `MCQService` create/read/update/delete, pagination search params, `recordAttempt`, `userOwnsMCQ` (mocked D1) | MCQ-001…MCQ-005 |
| [`test_suites/unit_tests/lib/mcq-generation-schema.test.ts`](./test_suites/unit_tests/lib/mcq-generation-schema.test.ts) | 16 | `TeksGenerationRequestSchema`, `MCQGenerationSchema`, `validateTeksRequest`, `validateGeneratedMCQ`, `generateTeksPrompt` | TEKS-002, TEKS-003 |

**`mcq-generation-schema` suite breakdown** (for traceability):

- **`TeksGenerationRequestSchema`**: valid parse; empty `subject` rejected; Zod vs helper whitespace behavior (table above).  
- **`MCQGenerationSchema`**: happy path; title length; question length; choice count; single correct choice.  
- **`validateTeksRequest` / `validateGeneratedMCQ`**: valid data; blank fields; order_index; empty choice text.  
- **`generateTeksPrompt`**: prompt contains standard code, subject, topic specifics.

---

## Security and Compliance (OWASP WSTG)

**Scheduling**: Feature-specific security cases are **implemented and run in [Implementation Phases](#implementation-phases)** (Phases 0–4). This section is the **global reference** for WSTG themes and layer-wide patterns.

**Reference**: [OWASP Web Security Testing Guide](https://owasp.org/www-project-web-security-testing-guide/) — use **versioned** scenario IDs when citing (e.g. `WSTG-v42-*`) per [project linking guidance](https://owasp.org/www-project-web-security-testing-guide/).

Below, mappings are **representative**; exact chapter URLs should use the stable `v42` path pattern, e.g.  
`https://owasp.org/www-project-web-security-testing-guide/v42/4-Web_Application_Security_Testing/...`

| WSTG area (examples) | QuizMaker application |
|----------------------|------------------------|
| **Authentication** (e.g. testing for authentication bypass, credential handling) | Login/signup, session cookies, middleware on `/` and `/mcqs/*` |
| **Session Management** | Cookie flags (httpOnly, secure, SameSite), session expiry (7-day requirement in PRD), logout |
| **Authorization** | MCQ ownership on CRUD and attempts |
| **Input Validation** | All JSON bodies and query params for auth and MCQ APIs |
| **API Testing** | Verb tampering, missing auth, unexpected content types |

### Security tests by layer

**Unit (Vitest)**

- Auth: timing-safe compare paths; session payload validation; reject malformed tokens.  
- MCQ: reject invalid choice sets; sanitization/length limits as coded.  
- No live network.

**Integration (Newman)**

- Unauthenticated access to protected routes returns **401** (or consistent implemented behavior).  
- Invalid/malformed JSON → **400** where specified.  
- Horizontal privilege: cannot `PUT/DELETE` another user’s `mcq` id.  
- Optional: replay session cookie after logout → should fail protected calls.

**UI (Playwright)**

- Navigate to `/mcqs` without login → lands on login (or implemented redirect).  
- No secret material in page source for session (smoke-level).  
- Cookie attributes verifiable where browser tools allow (document limitation if not assertable in Playwright alone).

---

## Explicit Exclusions (This Phase)

Per stakeholder direction:

- **No performance test strategy** — deferred.  
- **No accessibility test strategy** — deferred (note: TEST_CASE_GUIDE lists a11y as recommended globally; this plan defers **strategy** and suite design, not forbidding future axe usage).  
- **No test data cleanup automation** — data created by tests may remain until suites are developed and manually proofed.

---

## Test Data and Cleanup Policy

- **Current phase**: Tests may **leave data** in D1 for inspection; prefix or naming conventions for test users/MCQs should still be documented in collection README to avoid confusion with manual QA.  
- **Future**: Align with [docs/TEST_CASE_GUIDE.MD](./docs/TEST_CASE_GUIDE.MD) disposable data and cleanup once processes are approved.

---

## Risk Assessment and Coverage Gaps

### Ambiguities and assumptions

| Topic | Issue | Assumption for planning |
|-------|--------|-------------------------|
| PRD vs implementation — password | BASIC_AUTHENTICATION.md mentions “Salted SHA-256 (MVP)” in one place and implementation sections describe PBKDF2 | Tests assert **behavior of `lib/auth.ts` as implemented**, not the older MVP line |
| “Forgot password” | Marked future in PRD | **Out of scope** — no tests |
| MCQ form “auto-save draft” | Mentioned under UX in MCQ_CRUD.md | **Assumption**: treat as optional/future unless present in code; verify in implementation before automating |
| Rate limiting | MCQ_CRUD “Security” mentions rate limiting | **Assumption**: assert only if implemented in routes; otherwise gap |
| TEKS grades/subjects | PRD specifies Math/Science Grades 3–6 | Tests use documented `lib/teks.ts` data; do not invent extra subjects |
| TEKS request validation | Zod and `validateTeksRequest` overlap but differ on whitespace-only strings | **Documented in tests and** [Living document](#living-document--unit-tests--documented-behaviors); integration tests must cover 400 path after Zod parse when applicable |

### Coverage gaps (explicit)

- Performance and accessibility **strategies** — deferred phase.  
- Full OWASP manual penetration — this plan covers **automated-aligned** checks, not a full engagement.  
- Email-based flows — none in scope for auth (no forgot-password).  
- **OPENAI_LIVE_CALLS** — implemented in [`app/api/mcqs/generate-teks/route.ts`](./app/api/mcqs/generate-teks/route.ts); integration expects mock path when not `true`.  
- **CI integration job** — depends on **`next dev`** (`dev:ci`) and a reachable **`baseUrl`**; if D1 / Cloudflare bindings differ on GitHub-hosted runners vs local, the **integration** job may need adjustment (remote `baseUrl`, Wrangler, or self-hosted runner).  
- **Newman auth API (`quizmaker-auth`)** — documented integration gaps (malformed JSON, `Content-Type`, cookie assertions, etc.); see [Authentication API collection (Newman) — review notes](#authentication-api-collection-newman--review-notes).  
- **Newman MCQ (`quizmaker-mcq`)** — TEKS generation and full UI flows are **not** covered; exhaustive injection/length fuzzing deferred unless required by implementation.

### Testing risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Newman cookie handling differs from Postman GUI | Auth suites flaky or false negatives | Medium | Manual cookie injection + cookie jar flags per APITesting-Postman.mdc |
| Live OpenAI nondeterminism | Brittle assertions | Medium | Primary automation with `OPENAI_LIVE_CALLS=false` and schema-focused assertions |
| D1 state shared across runs | Interference | Medium | Unique emails/MCQ titles per run even without cleanup |
| CI integration vs local stack | Integration job fails if app/D1 not available in runner | Medium | Align `baseUrl` / bindings with [`.github/workflows/ci.yml`](./.github/workflows/ci.yml); see [Coverage gaps](#coverage-gaps-explicit) |

### Integrated API suites — review notes (coverage & security)

Supplements [Coverage gaps (explicit)](#coverage-gaps-explicit) and [Authentication API collection (Newman) — review notes](#authentication-api-collection-newman--review-notes) with a consolidated view of **Newman Stages 1–4** (harness, auth, MCQ, TEKS). Not a substitute for full WSTG walk-throughs or browser-level testing.

**Coverage gaps (integration and automation)**

1. **Authentication (`quizmaker-auth`)** — No **non-JSON** bodies or wrong/missing **`Content-Type`** on signup/login. No **`Set-Cookie`** assertions (name, **HttpOnly**, **Secure**, **SameSite**). **`POST /api/auth/logout`** without an existing session not explicitly covered. No **boundary / injection-style** strings in signup fields beyond current cases. **Rate limiting / lockout** not covered unless implemented in routes.
2. **MCQ (`quizmaker-mcq`)** — **Cross-user `GET /api/mcqs/:id`** (IDOR read) not explicitly asserted (cross-user **PUT/DELETE** are covered). **Fuzz / length limits** on titles, questions, choices (oversized payloads) not systematically covered in Newman. **Malformed JSON** on MCQ **POST/PUT** not covered. **TEKS UI** and full **preview** flows are not in these API collections.
3. **TEKS (`quizmaker-teks`)** — **`OPENAI_LIVE_CALLS=true`** (live OpenAI) path is **not** part of stable Newman assertions (by design: mock path for **200**). **429 / 503 / 504** from the AI client are not exercised. **Generate-teks** with **valid TEKS fields** but edge lengths (e.g. very long `topic_specifics`) not exhaustively covered.
4. **CI** — **GitHub Actions `integration`** job depends on **`next dev`** + app/D1 behavior on the runner; may differ from a developer’s **Wrangler** / **Cloudflare** setup—may need tuning or a **staging `baseUrl`**.
5. **UI / E2E** — **Playwright** smoke and **E2E-001…E2E-010** (and **E2E-009** TEKS UI) remain **out of scope** for current Newman suites.

**Security-relevant observations**

1. **Newman limits** — Does not validate **browser** concerns: **CSRF**, **cookie theft**, **CSP**, **clickjacking**—complement with **E2E** or **manual WSTG** where required.
2. **Session / cookies** — Same as existing auth review notes: **strict string** assertions on errors help regression but can break on **i18n** or copy changes.
3. **API surface** — **Middleware** does not authenticate **`/api/*`** by design; each route must enforce auth—the suites spot-check **401** on key routes, not every **verb/path** combination.
4. **Artifacts** — **JUnit/HTML** reports must stay free of **secrets**; CI is configured for XML/HTML only—**operational discipline** on uploads still matters.
5. **Account enumeration** — Auth suite already notes **consistent “Invalid credentials”** for wrong password vs unknown email (anti-enumeration)—still worth periodic **product review**.

---

## CI/CD and Reporting

- **GitHub Actions**: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) — job **`unit`** runs **`npm run test:run:ci`** (Vitest + JUnit → `test_suites/reports/vitest-junit.xml`); job **`integration`** **`needs: unit`**, starts **`npm run dev:ci`**, **`wait-on`** `http://127.0.0.1:3000`, runs **`npm run test:integration`**. Artifacts: **vitest-junit**, **newman-reports** (`*.xml`, `*.html`); do **not** upload secrets or cookie jars.  
- **Unit (local)**: `npm test` / `npm run test:run` with [`vitest.config.mjs`](./vitest.config.mjs). **CI / JUnit file**: `npm run test:run:ci`.  
- **Integration**: [`scripts/run-integration.sh`](./scripts/run-integration.sh) runs **harness**, **auth**, **MCQ**, **TEKS** with [`local.postman_environment.json`](./test_suites/API_integration_tests/postman/environments/local.postman_environment.json) and reporters **cli**, **junit**, **htmlextra** (see [Integration harness (Newman)](#integration-harness-newman)).  
- **UI**: Playwright Test (per [PlaywrightTesting.mdc](./.cursor/rules/PlaywrightTesting.mdc)); `npm run test:playwright` / `test:playwright:list`; HTML + JUnit under `test_suites/UI_tests/` (gitignored); traces/screenshots per config.  
- Publish JUnit / Newman XML (and optional HTML) where Jenkins, GitHub Actions, or similar consumes them.

---

## Bugs

| ID | Description | Detecting test(s) | Status |
|----|-------------|-------------------|--------|
| — | — | — | — |

*(Populate per TEST_CASE_GUIDE when failures are confirmed as defects.)*

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-04-07 | Test plan | Initial draft from PRDs + templates |
| 1.1 | 2026-04-07 | Test plan | Major end-to-end scenarios mapped to requirements |
| 1.2 | 2026-04-07 | Test plan | Implementation phases with per-phase security testing |
| 1.3 | 2026-04-07 | Test plan | Unit Test Implementation Plan (approved subsection) |
| 1.4 | 2026-04-07 | Test plan | Living-document guidance; unit inventory; TEKS Zod vs validateTeksRequest behavior + tests |
| 1.5 | 2026-04-08 | Test plan | Newman Stage 1 harness documented: Current Status, Phase 0, Living document (integration subsection), CI/CD; version bump |
| 1.6 | 2026-04-08 | Test plan | Test layout: `test_suites/` with `unit_tests`, `API_integration_tests`, `UI_tests`; Vitest + Postman paths moved; `tests/integration/` removed; guide + vitest rule aligned |
| 1.7 | 2026-04-08 | Test plan | Stage 2 Newman auth collection (`quizmaker-auth`); `test:integration` runs harness + auth; JUnit `newman-harness-junit.xml` + `newman-auth-junit.xml`; Phase 1 integration row updated |
| 1.8 | 2026-04-08 | Test plan | Living document: Newman auth review notes (coverage gaps + security observations); TOC; Risk Assessment coverage-gaps bullet; version bump |
| 1.9 | 2026-04-08 | Test plan | Stage 3 Newman MCQ collection (`quizmaker-mcq`); `test:integration` runs harness + auth + MCQ; JUnit `newman-mcq-junit.xml`; Current Status, Phase 0/2, Living document (integration), CI/CD, Risk coverage gaps; version bump |
| 1.10 | 2026-04-08 | Test plan | Stage 4 Newman TEKS (`quizmaker-teks`); `generate-teks` **401** + `OPENAI_LIVE_CALLS` mock; `test:integration` + JUnit `newman-teks-junit.xml`; Phase 3 + Living document + CI/CD + Risk; version bump |
| 1.11 | 2026-04-09 | Test plan | Stage 5 CI: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml); `test:run:ci`, `dev:ci`, Newman htmlextra + [`scripts/run-integration.sh`](./scripts/run-integration.sh); `.gitignore`; Current Status, Phase 0/4, Living document (aggregate Newman counts, Vitest JUnit + HTML paths), CI/CD, Risk; version bump |
| 1.12 | 2026-04-09 | Test plan | Risk Assessment: [Integrated API suites — review notes](#integrated-api-suites--review-notes-coverage--security) (coverage gaps + security); TOC; version bump |
| 1.13 | 2026-04-09 | Test plan | UI/E2E stack documented as **Playwright**; links to [PlaywrightTesting.mdc](./.cursor/rules/PlaywrightTesting.mdc); [SeleniumTesting.mdc](./.cursor/rules/SeleniumTesting.mdc) archived; pyramid, phases, CI/reporting, and E2E preamble updated |
| 1.14 | 2026-04-09 | Test plan | Playwright **Stage 0**: [`test_suites/UI_tests/playwright.config.ts`](./test_suites/UI_tests/playwright.config.ts), smoke spec, `npm run test:playwright`; Current Status, Phase 0, CI/CD bullets; [`test_suites/UI_tests/README.md`](./test_suites/UI_tests/README.md) |
| 1.15 | 2026-04-09 | Test plan | Playwright **Stage 1**: [`auth-fixture.ts`](./test_suites/UI_tests/src/fixtures/auth-fixture.ts) (`POST /api/auth/signup` → `storageState`), [`authenticated-smoke.spec.ts`](./test_suites/UI_tests/src/tests/authenticated-smoke.spec.ts); README; Current Status |
| 1.16 | 2026-04-10 | Test plan | Playwright **Stage 2**: auth POMs, [`auth-login.spec.ts`](./test_suites/UI_tests/src/tests/auth-login.spec.ts), [`auth-signup.spec.ts`](./test_suites/UI_tests/src/tests/auth-signup.spec.ts), [`register-via-api.ts`](./test_suites/UI_tests/src/helpers/register-via-api.ts); README; Current Status |
| 1.17 | 2026-04-10 | Test plan | Playwright **Stage 3 (MCQ list)**: [`mcq-list.spec.ts`](./test_suites/UI_tests/src/tests/mcq-list.spec.ts), [`mcq-list.page.ts`](./test_suites/UI_tests/src/pages/mcq-list.page.ts), [`create-mcq-via-api.ts`](./test_suites/UI_tests/src/helpers/create-mcq-via-api.ts); README Stage 3; Current Status; Phase 2 MCQ UI row |
| 1.18 | 2026-04-10 | Test plan | Playwright **Stage 4 (MCQ create/edit)**: [`mcq-create-edit.spec.ts`](./test_suites/UI_tests/src/tests/mcq-create-edit.spec.ts), [`mcq-form.page.ts`](./test_suites/UI_tests/src/pages/mcq-form.page.ts); helper `POST /api/mcqs` returns **id**; README Stage 4; Current Status; Phase 2 MCQ UI row |
| 1.19 | TBD | Test plan | Playwright **Stage 5** — TEKS UI on create (**⏳**); [`app/mcqs/create/page.tsx`](./app/mcqs/create/page.tsx) through [`teks-generation-dialog.tsx`](./components/teks-generation-dialog.tsx); cascaded topic selection **⏳** |
| 1.20 | TBD | Test plan | Playwright **Stage 6** — preview with answer submission (**⏳**); [`app/mcqs/[id]/preview/page.tsx`](./app/mcqs/[id]/preview/page.tsx) attempt recording **⏳** |
| 1.21 | TBD | Test plan | Playwright **Stage 7** — logout / session invalidation & protected-route access (**⏳**); packaging **⏳** |
| 1.22 | TBD | Test plan | Playwright **Stage 8** — CI smoke & full regression bundle integration (**⏳**); [`playwright.config.ts`](./test_suites/UI_tests/playwright.config.ts) gating **⏳** |
