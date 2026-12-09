import { api, expect, go, rowOf, test } from "./fixtures";

test("contacts filter by status with a count on each", async ({ page, request }) => {
  const contacts = await api(request, "/contacts");
  const count = (s?: string) => contacts.filter((c: any) => !s || c.status === s).length;
  await page.goto("/contacts");
  for (const [label, status] of [["All", undefined], ["Lead", "lead"], ["Qualified", "qualified"], ["Customer", "customer"]] as const) {
    const chip = page.getByRole("button", { name: new RegExp(`^${label} \\d+$`) });
    await expect(chip).toContainText(String(count(status)));
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("table.data tbody tr")).toHaveCount(count(status));
    if (status) {
      const badges = await page.locator("table.data tbody td .badge").allInnerTexts();
      expect(new Set(badges)).toEqual(new Set([label]));
    }
  }
  // Search works together with the filter
  await page.getByRole("button", { name: /^Lead / }).click();
  await page.getByRole("searchbox").fill("zzzz");
  await expect(page.getByText("Nothing matches your search")).toBeVisible();
});

test("each record page shows and links to its related records", async ({ page, request }) => {
  const deals = await api(request, "/deals");
  const deal = deals.find((d: any) => d.contact_id && d.organization_id && d.stage === "negotiation");
  const orgDeals = deals.filter((d: any) => d.organization_id === deal.organization_id);

  // Deal page -> organization and contact
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
  await expect(page.getByRole("link", { name: deal.organization_name })).toBeVisible();
  await page.getByRole("link", { name: deal.contact_name }).first().click();

  // Contact page -> organization and the deals they are the main contact on
  await expect(page.getByRole("heading", { level: 1, name: deal.contact_name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: deal.name })).toBeVisible();
  await page.getByRole("region", { name: "Details" }).getByRole("link", { name: deal.organization_name }).click();

  // Organization page -> its contacts and deals
  await expect(page.getByRole("heading", { level: 1, name: deal.organization_name })).toBeVisible();
  const contacts = (await api(request, "/contacts")).filter((c: any) => c.organization_id === deal.organization_id);
  await expect(page.getByRole("region", { name: "Contacts" }).locator("li")).toHaveCount(contacts.length);
  await expect(page.getByRole("region", { name: "Deals" }).locator("li")).toHaveCount(orgDeals.length);
  await page.getByRole("region", { name: "Deals" }).getByRole("link", { name: deal.name }).click();
  await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();

  // Table names open the record pages too
  await go(page, "Organizations");
  await rowOf(page, deal.organization_name).first().getByRole("link", { name: deal.organization_name }).click();
  await expect(page.getByRole("heading", { level: 1, name: deal.organization_name })).toBeVisible();
});
