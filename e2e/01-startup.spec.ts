import { expect, go, test } from "./fixtures";

test("opens on the dashboard with sample data in every section", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hello")).toBeVisible();
  await expect(page.getByTestId("kpi-open-value")).not.toHaveText("$0");
  await expect(page.getByTestId("funnel-new")).toBeVisible();
  await expect(page.getByTestId("follow-up").first()).toBeVisible();
  await expect(page.getByTestId("recent-activity")).toHaveCount(10);

  for (const section of ["Organizations", "Contacts", "Deals"] as const) {
    await go(page, section);
    await expect(page.locator("table.data tbody tr").nth(10)).toBeVisible();
  }
  await go(page, "Pipeline");
  expect(await page.getByTestId("deal-card").count()).toBe(40);
});
