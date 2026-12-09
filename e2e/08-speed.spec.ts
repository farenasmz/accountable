import { expect, resetData, test } from "./fixtures";

// Each screen should be ready in under a second. Measured from the click on the sidebar link
// (or the page load) to the screen's own content being on the page.
const BUDGET_MS = 1000;

const screens: [string, string, (p: import("@playwright/test").Page) => Promise<void>][] = [
  ["Dashboard", "/", async (p) => { await expect(p.getByTestId("kpi-open-value")).toBeVisible(); await expect(p.getByTestId("recent-activity").first()).toBeVisible(); }],
  ["Organizations", "/organizations", async (p) => { await expect(p.locator("table.data tbody tr").first()).toBeVisible(); }],
  ["Contacts", "/contacts", async (p) => { await expect(p.locator("table.data tbody tr").first()).toBeVisible(); }],
  ["Deals", "/deals", async (p) => { await expect(p.locator("table.data tbody tr").first()).toBeVisible(); }],
  ["Pipeline", "/pipeline", async (p) => { await expect(p.getByTestId("deal-card").first()).toBeVisible(); }],
];

for (const [scale, label] of [[1, "the sample data"], [10, "ten times the sample data"]] as const) {
  test.describe(`speed with ${label}`, () => {
    test.beforeEach(() => resetData(false, scale));

    for (const [name, url, ready] of screens) {
      test(`${name} is ready in under a second`, async ({ page }) => {
        // Load the app once first, so the measurement is the screen and not the first download of the code
        await page.goto("/organizations");
        await expect(page.locator("table.data tbody tr").first()).toBeVisible();
        const started = Date.now();
        await page.goto(url);
        await ready(page);
        const took = Date.now() - started;
        console.log(`${label}: ${name} ${took} ms`);
        expect(took).toBeLessThan(BUDGET_MS);
      });
    }
  });
}

test.describe("very long lists", () => {
  test.beforeEach(() => resetData(false, 10));

  test("a long table shows the first rows and the rest on request, and search still finds every record", async ({ page, request }) => {
    const contacts = await (await request.get("/api/contacts")).json();
    expect(contacts.length).toBeGreaterThan(1000);
    await page.goto("/contacts");
    const rows = page.locator("table.data tbody tr");
    await expect(rows).toHaveCount(200);
    await expect(page.getByText(`Showing 200 of ${contacts.length}`)).toBeVisible();
    await page.getByRole("button", { name: "Show more" }).click();
    await expect(rows).toHaveCount(400);
    // Search covers the whole list, not just the rows drawn
    const last = contacts[contacts.length - 1].name;
    await page.getByLabel("Search contacts").fill(last);
    await expect(rows.first()).toContainText(last);
    await expect(page.getByRole("button", { name: "Show more" })).toHaveCount(0);
  });
});

test.describe("server problems", () => {
  test.use({ expectErrors: true });
  test("when the server cannot be reached, a screen says so instead of staying blank", async ({ page }) => {
  await page.route("**/api/organizations", (route) => route.fulfill({ status: 500, body: "{}" }));
  await page.goto("/organizations");
  await expect(page.getByRole("alert")).toBeVisible();
});
});
