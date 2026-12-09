import { defineConfig } from "@playwright/test";
import path from "node:path";

// End-to-end tests start the app themselves, on their own ports and their own database,
// so running them never touches the real data.
const API_PORT = 8765;
const WEB_PORT = 5765;
const testDb = path.resolve("data", "e2e.db");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  // On CI also write the HTML report, which the workflow uploads when a run fails.
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: process.env.E2E_CHANNEL ?? "chrome",
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: `uv run uvicorn app.main:app --port ${API_PORT} --app-dir backend`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ACCOUNTABLE_DB: testDb, ACCOUNTABLE_TODAY: "" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run dev --workspace frontend -- --port ${WEB_PORT} --strictPort --no-open`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      env: { ACCOUNTABLE_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
