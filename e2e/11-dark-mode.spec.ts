import type { Page } from "@playwright/test";
import { api, expect, test } from "./fixtures";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";

const toggle = (page: Page) => page.getByRole("button", { name: /Switch to (dark|light) mode/ });
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);

async function openPages(request: Parameters<typeof api>[0]) {
  const [org] = await api(request, "/organizations");
  const [contact] = await api(request, "/contacts");
  const [deal] = await api(request, "/deals");
  return [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    `/organizations/${org.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
  ];
}

test("starts in light mode and the toggle says what it will switch to", async ({ page }) => {
  await page.goto("/");
  await expect(toggle(page)).toHaveText(/Switch to dark mode/);
  await expect(toggle(page)).toContainText("Light mode is on.");
  expect(await theme(page)).toBe("light");
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_PAGE);
});

test("switches to dark and back, and the choice is kept after a reload", async ({ page }) => {
  await page.goto("/");
  await toggle(page).click();
  expect(await theme(page)).toBe("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);
  await expect(toggle(page)).toHaveText(/Switch to light mode/);
  await expect(toggle(page)).toContainText("Dark mode is on.");

  await page.reload();
  expect(await theme(page)).toBe("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);

  await toggle(page).click();
  await page.reload();
  expect(await theme(page)).toBe("light");
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_PAGE);
});

test("the toggle is on every page and works there, in both directions", async ({ page, request }) => {
  await page.goto("/");
  await toggle(page).click();
  for (const url of await openPages(request)) {
    await page.goto(url);
    expect(await theme(page), `${url} opens in the saved mode`).toBe("dark");
    await expect(page.getByRole("navigation", { name: "Main" }).locator(".theme-toggle")).toBeVisible();
    await expect(page.locator(".sidebar")).toHaveCSS("background-color", BLACK);
    await toggle(page).click();
    expect(await theme(page), `${url} switches to light`).toBe("light");
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_PAGE);
    await toggle(page).click();
    expect(await theme(page), `${url} switches back to dark`).toBe("dark");
    await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);
  }
});

test("works by keyboard", async ({ page }) => {
  await page.goto("/");
  await toggle(page).focus();
  await page.keyboard.press("Enter");
  expect(await theme(page)).toBe("dark");
  await page.keyboard.press("Space");
  expect(await theme(page)).toBe("light");
});

test("the saved mode is on the page before the app's own script runs", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("accountable-theme", "dark"));
  await page.route("**/src/main.tsx*", (route) => route.abort("aborted"));
  await page.goto("/");
  expect(await theme(page)).toBe("dark");
});

test("the charts follow the mode", async ({ page }) => {
  const chartColors = () =>
    page.evaluate(() => {
      const grid = document.querySelector(".recharts-cartesian-grid-horizontal line");
      const tick = document.querySelector(".recharts-cartesian-axis-tick-value");
      return { grid: getComputedStyle(grid!).stroke, tick: getComputedStyle(tick!).fill };
    });
  await page.goto("/");
  await expect(page.locator(".recharts-area-curve")).toHaveCount(1);
  const light = await chartColors();
  await toggle(page).click();
  const dark = await chartColors();
  expect(dark.grid).not.toBe(light.grid);
  expect(dark.tick).not.toBe(light.tick);
  // Series keep their colors in both modes
  await expect(page.locator(".recharts-area-curve")).toHaveCSS("stroke", "rgb(6, 214, 160)");
});

test.describe("a computer set to dark", () => {
  test.use({ colorScheme: "dark" });

  test("does not change the app, which stays light until the toggle is used", async ({ page }) => {
    await page.goto("/");
    expect(await theme(page)).toBe("light");
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_PAGE);
  });
});

test("an unknown saved value is treated as light", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("accountable-theme", "purple"));
  await page.goto("/");
  expect(await theme(page)).toBe("light");
});
