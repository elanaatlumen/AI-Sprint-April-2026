import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config for QuizMaker UI tests.
 * Canonical layout: test_suites/UI_tests/src/{tests,pages,fixtures}
 * Run npm scripts from repo root so `process.cwd()` resolves correctly.
 * @see .cursor/rules/PlaywrightTesting.mdc
 */
const repoRoot = process.env.PLAYWRIGHT_REPO_ROOT ?? process.cwd();
const configDir = path.join(repoRoot, "test_suites", "UI_tests");

const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./src/tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    [
      "html",
      {
        outputFolder: path.join(configDir, "playwright-report"),
        open: "never",
      },
    ],
    ["list"],
    [
      "junit",
      {
        outputFile: path.join(configDir, "test-results", "playwright-junit.xml"),
      },
    ],
  ],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev:ci",
    cwd: repoRoot,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
