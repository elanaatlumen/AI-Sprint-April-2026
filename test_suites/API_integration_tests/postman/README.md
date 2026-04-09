# Postman + Newman integration tests

## Collections

| Collection | Purpose |
|------------|---------|
| `collections/quizmaker-harness.postman_collection.json` | Stage 1 smoke: `GET /api/auth/me` unauthenticated → **401**. |
| `collections/quizmaker-auth.postman_collection.json` | Stage 2: signup/login/logout/me negatives and `GET /api/mcqs` without session. Unique `integration-auth-{timestamp}@example.com` per run. |
| `collections/quizmaker-mcq.postman_collection.json` | Stage 3: MCQ CRUD, list/search/pagination, attempts, cross-user **PUT/DELETE** (404). Self-contained signups for users A/B; collection variables prefix titles/emails (`mcqTitlePrefix`, `mcqUserEmailA`, etc.). |
| `collections/quizmaker-teks.postman_collection.json` | Stage 4: `POST /api/mcqs/generate-teks` — **401** without session, **400** (Zod + `validateTeksRequest`), **200** with valid TEKS body when **`OPENAI_LIVE_CALLS` is not `true`** (deterministic mock; no OpenAI call). |

`npm run test:integration` runs **harness → auth → MCQ → TEKS** (same environment file).

**TEKS integration**: Assertions assume the app returns the **mock** MCQ when live OpenAI is off (default for stable runs). Set **`OPENAI_LIVE_CALLS=true`** in `.dev.vars` (or env) only when you want real OpenAI; if that variable is `true`, the Stage 4 **200** request may still pass shape checks but will **not** match the mock title prefix.

## Prerequisites

- **Running app**: `npm run dev` (default `http://127.0.0.1:3000`). Match `baseUrl` in the environment file.

## Run

```bash
npm run test:integration
```

Requires **bash** (uses `scripts/run-integration.sh`). Reporters: **cli**, **junit**, **htmlextra** (see [`newman-reporter-htmlextra`](https://www.npmjs.com/package/newman-reporter-htmlextra)).

### Report output (gitignored)

| Path | Format |
|------|--------|
| `reports/newman-{harness,auth,mcq,teks}-junit.xml` | JUnit (one per collection) |
| `reports/newman-{harness,auth,mcq,teks}.html` | HTML (one per collection) |

Unit tests emit JUnit when using `npm run test:run:ci` → `test_suites/reports/vitest-junit.xml` (also gitignored).

**CI**: [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) runs **unit** (`test:run:ci`) then **integration** (`test:integration` with `dev:ci` server). Uploaded artifacts are XML/HTML only — do not store `.dev.vars`, API keys, or cookie jars in artifacts.

## Environment (`environments/local.postman_environment.json`)

| Variable | Purpose |
|----------|---------|
| `baseUrl` | Origin of the QuizMaker app (no trailing slash). |
| `sessionCookieName` | Matches `SESSION_COOKIE_NAME` in `lib/auth.ts` (`quizmaker-session`). Used for manual `Cookie` headers if needed. |
| `sessionCookieValue` | Optional; auth collection relies on Newman’s cookie jar between requests. |

## Cookie jar vs manual `Cookie` (Newman)

Per `test_plan.md` and `.cursor/rules/APITesting-Postman.mdc`:

- **Postman GUI**: Prefer the built-in cookie jar so `Set-Cookie` from login/signup is sent on later requests.
- **Newman CLI**: Cookie persistence can be flaky (especially with `httpOnly` cookies). Prefer verifying behavior with **`--cookie-jar` / `--export-cookie-jar`** pointing to a **gitignored** file, or store the session value in `sessionCookieValue` and send `Cookie: quizmaker-session=<value>` on authenticated requests.

Do not commit cookie jar files or live session values.
