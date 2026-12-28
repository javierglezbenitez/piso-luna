/**
 * Playwright configuration for the Piso Luna MVP (backlog T-04).
 *
 * NOTE: the environment denied writing `playwright.config.ts` at the repository
 * root, so the file lives in `e2e/`. Playwright resolves the config explicitly:
 *
 *   npx playwright test --config e2e/playwright.config.ts
 *
 * (the `npm run e2e` script does exactly that). `testDir` is resolved relative
 * to this file, hence "./".
 *
 * The suite runs against an already deployed instance, so there is no
 * `webServer` block: deploy and smoke first, then run the tests.
 *
 *   node scripts/deploy.mjs staging
 *   node scripts/smoke.mjs http://localhost:5001
 *   npm run e2e
 *
 * Against the dev server instead: E2E_BASE_URL=http://localhost:3000 npm run e2e
 *
 * `retries` stays at 0 because the app has no delete endpoint: retrying a test
 * that already posted an expense would face a dirty database.
 */
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  // One worker: every test shares the single SQLite database of the container.
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5001",
    // retain-on-failure: with retries 0, "on-first-retry" would never record.
    trace: "retain-on-failure",
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      // Default to Playwright's bundled Chromium (installed with `npm run
      // e2e:install`). Set E2E_CHANNEL=msedge (or another installed channel)
      // to use a system browser instead.
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}),
      },
    },
  ],
});
