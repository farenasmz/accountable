import type { APIRequestContext, Page } from "@playwright/test";
import { expect, go, test, api } from "./fixtures";

const SCREENS = ["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"] as const;

async function screenshotEverything(page: Page, request: APIRequestContext, prefix: string) {
  await page.goto("/");
  await page.locator(".hello").waitFor();
  await page.waitForTimeout(300);
  for (const s of SCREENS) {
    await go(page, s);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `e2e/screenshots/${prefix}${s.toLowerCase()}.png`, fullPage: true });
  }
  const [org] = await api(request, "/organizations");
  const [contact] = await api(request, "/contacts");
  const [deal] = await api(request, "/deals");
  for (const [name, url] of [["organization-page", `/organizations/${org.id}`], ["contact-page", `/contacts/${contact.id}`], ["deal-page", `/deals/${deal.id}`]]) {
    await page.goto(url);
    await page.getByRole("heading", { level: 2, name: "Timeline" }).waitFor();
    await page.screenshot({ path: `e2e/screenshots/${prefix}${name}.png`, fullPage: true });
  }
  await go(page, "Deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  await page.screenshot({ path: `e2e/screenshots/${prefix}form-add-deal.png` });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Delete / }).first().click();
  await expect(page.getByRole("alertdialog")).toContainText("will be deleted");
  await page.screenshot({ path: `e2e/screenshots/${prefix}confirm-delete.png` });
}

test("takes a screenshot of every screen for the manual review", async ({ page, request }) => {
  await screenshotEverything(page, request, "");
});

test("takes a screenshot of every screen in dark mode for the manual review", async ({ page, request }) => {
  await page.addInitScript(() => window.localStorage.setItem("accountable-theme", "dark"));
  await screenshotEverything(page, request, "dark-");
});

test("uses the bundled brand fonts and makes no requests outside this computer", async ({ page }) => {
  const hosts = new Set<string>();
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith("http")) hosts.add(u.hostname);
  });
  await page.goto("/");
  // The greeting also shows while the dashboard is loading; the figures (in the mono font) come with the data.
  await page.getByTestId("kpi-open-value").waitFor();
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      sans: document.fonts.check('600 14px "Instrument Sans"'),
      serif: document.fonts.check('400 40px "Instrument Serif"'),
      mono: document.fonts.check('600 14px "JetBrains Mono"'),
      loaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")),
    };
  });
  expect(fonts.sans && fonts.serif && fonts.mono).toBe(true);
  expect(new Set(fonts.loaded)).toEqual(new Set(["Instrument Sans", "Instrument Serif", "JetBrains Mono"]));
  expect([...hosts]).toEqual(["127.0.0.1"]);
});
