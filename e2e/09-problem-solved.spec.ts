import { api, expect, go, test } from "./fixtures";

test("from the dashboard and from any record, the salesperson can see who, what, last and next", async ({ page, request }) => {
  // Dashboard: what's in the pipeline, what happened last, what's next
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Pipeline funnel" })).toBeVisible();
  await expect(page.getByTestId("kpi-open-value")).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent activity" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Follow-ups" }).getByTestId("follow-up").first()).toBeVisible();
  await page.getByTestId("recent-activity").first().getByRole("link").first().click();
  await expect(page.getByRole("region", { name: "Timeline" })).toBeVisible();

  const customer = (await api(request, "/deals")).find((d: any) => d.stage === "won");

  // Organization: its contacts (who), deals (what), and timeline (what happened last)
  await page.goto(`/organizations/${customer.organization_id}`);
  await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link").first()).toBeVisible();
  await expect(page.getByTestId("activity").first()).toBeVisible();

  // Contact: their organization, their deals, their timeline
  await page.goto(`/contacts/${customer.contact_id}`);
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Deals" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log activity" })).toBeVisible();

  // Deal: stage, value, contact, timeline, and a way to set the next step
  await page.goto(`/deals/${customer.id}`);
  await expect(page.locator(".page-top .badge")).toContainText("Won");
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Main contact");
  await expect(page.getByTestId("activity").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Log activity" })).toBeVisible();
  await go(page, "Pipeline");
});
