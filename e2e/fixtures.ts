import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";

export const TEST_DB = path.resolve("data", "e2e.db");

/** Resets the test database (never the real one) to the sample data, or to empty. */
export function resetData(empty = false, scale = 1) {
  const args = ["run", "python", "-m", "app.seed", ...(empty ? ["--empty"] : []), ...(scale > 1 ? ["--scale", String(scale)] : [])];
  execFileSync("uv", args, { env: { ...process.env, ACCOUNTABLE_DB: TEST_DB }, stdio: "pipe", shell: process.platform === "win32" });
}

export const test = base.extend<{ consoleErrors: string[]; freshData: void; expectErrors: boolean }>({
  // Set to true by a test that breaks the server on purpose
  expectErrors: [false, { option: true }],
  // Every test starts from the sample data. (A fixture, not a beforeEach: a hook declared in a shared
  // module only attaches to the first spec file that imports it.)
  freshData: [
    async ({}, use) => {
      resetData();
      await use();
    },
    { auto: true },
  ],
  consoleErrors: [
    async ({ page, expectErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      // Requests cancelled by a reload or navigation are not errors
      page.on("requestfailed", (r) => r.failure()?.errorText !== "net::ERR_ABORTED" && errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
      page.on("response", (r) => r.status() >= 400 && errors.push(`http ${r.status()}: ${r.url()}`));
      await use(errors);
      if (!expectErrors) expect(errors, "the browser console should have no errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function api<T = any>(request: APIRequestContext, url: string): Promise<T> {
  const r = await request.get(`/api${url}`);
  expect(r.ok(), `${url} should load`).toBeTruthy();
  return r.json();
}

export async function go(page: Page, nav: "Dashboard" | "Organizations" | "Contacts" | "Deals" | "Pipeline") {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: nav }).click();
  await expect(nav === "Dashboard" ? page.locator(".hello") : page.getByRole("heading", { name: nav, level: 1 })).toBeVisible();
}

/** Today as the app sees it (the server's date). */
export async function today(request: APIRequestContext): Promise<string> {
  return (await api(request, "/dashboard")).today;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** $12,500 for 1250000 cents, the way the app writes it. */
export function money(cents: number): string {
  return "$" + Math.round(cents / 100).toLocaleString("en-US");
}

export const rowOf = (page: Page, text: string | RegExp) => page.locator("table.data tbody tr", { hasText: text });
