/**
 * Automatic browser tests (Playwright, free and open source).
 *
 * They drive a real browser through the app the way a person would. They use the Microsoft Edge
 * that comes with Windows (channel "msedge"), so no extra browser download is needed.
 *
 * Before running: start the backend (port 8000) and the website (port 3000), then:
 *   npm run test:e2e
 * See docs/08-TESTING.md.
 */
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,          // tests share one local database: run them one after another
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    channel: process.env.E2E_BROWSER_CHANNEL || "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } }, testIgnore: /phone\.spec/ },
    { name: "phone", use: { ...devices["Pixel 5"], channel: process.env.E2E_BROWSER_CHANNEL || "msedge" }, testMatch: /phone\.spec/ },
  ],
});
