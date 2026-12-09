import type { Page } from "@playwright/test";
import { api, expect, go, resetData, rowOf, test } from "./fixtures";

async function nameColumn(page: Page): Promise<string[]> {
  return page.locator("table.data tbody td.name").allInnerTexts();
}
const sameOrder = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base", numeric: true });

const ORG = "Zephyr Test Org";
const sortButton = (page: Page, name: string) => page.getByRole("columnheader", { name }).getByRole("button");

test.describe("organizations", () => {
  test("add, search, sort, edit and delete, with every change kept after a reload", async ({ page }) => {
    await page.goto("/organizations");
    await go(page, "Organizations");

    // Required fields are checked before saving, with a message beside the field
    await page.getByRole("button", { name: "Add organization" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Add organization" }).click();
    await expect(page.getByRole("dialog")).toContainText("This is required");
    await page.getByLabel("Name").fill(ORG);
    await page.getByLabel(/Industry/).fill("Aerospace");
    await page.getByRole("dialog").getByRole("button", { name: "Add organization" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Search
    await page.getByRole("searchbox").fill("zephyr");
    await expect(page.locator("table.data tbody tr")).toHaveCount(1);
    await page.getByRole("searchbox").fill("no such company");
    await expect(page.getByText("Nothing matches your search")).toBeVisible();
    await page.getByRole("searchbox").fill("");

    // Sort by clicking the heading, both ways
    await sortButton(page, "Name").click();
    let names = await nameColumn(page);
    expect(names).toEqual([...names].sort(sameOrder));
    await sortButton(page, "Name").click();
    names = await nameColumn(page);
    expect(names).toEqual([...names].sort(sameOrder).reverse());

    // Edit
    await page.reload();
    await page.getByRole("searchbox").fill("zephyr");
    await rowOf(page, ORG).getByRole("button", { name: `Edit ${ORG}` }).click();
    await page.getByLabel("Name").fill("Zephyr Renamed");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.reload();
    await page.getByRole("searchbox").fill("zephyr");
    await expect(rowOf(page, "Zephyr Renamed")).toHaveCount(1);

    // Delete asks first
    await rowOf(page, "Zephyr Renamed").getByRole("button", { name: "Delete Zephyr Renamed" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("Delete Zephyr Renamed?");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(rowOf(page, "Zephyr Renamed")).toHaveCount(1);
    await rowOf(page, "Zephyr Renamed").getByRole("button", { name: "Delete Zephyr Renamed" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.reload();
    await page.getByRole("searchbox").fill("zephyr");
    await expect(page.locator("table.data tbody tr")).toHaveCount(0);
  });

  test("the delete dialog states what happens to linked records, and they are kept", async ({ page, request }) => {
    const orgs = await api(request, "/organizations");
    const org = orgs.find((o: any) => o.contact_count > 1 && o.deal_count > 0);
    const contactsBefore = (await api(request, "/contacts")).length;
    const dealsBefore = (await api(request, "/deals")).length;
    await page.goto("/organizations");
    await page.getByRole("searchbox").fill(org.name);
    await rowOf(page, org.name).first().getByRole("button", { name: `Delete ${org.name}` }).click();
    const parts = [`${org.contact_count} contact${org.contact_count === 1 ? "" : "s"}`, `${org.deal_count} deal${org.deal_count === 1 ? "" : "s"}`];
    await expect(page.getByRole("alertdialog")).toContainText(`Its ${parts.join(" and ")} will be kept with no organization.`);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    expect(await api(request, "/contacts")).toHaveLength(contactsBefore);
    expect(await api(request, "/deals")).toHaveLength(dealsBefore);

    // Linked contacts now show "No organization" and can't be saved without one
    await go(page, "Contacts");
    await page.getByRole("searchbox").fill("");
    const orphan = page.locator("table.data tbody tr", { hasText: "No organization" }).first();
    await expect(orphan).toBeVisible();
    await orphan.getByRole("button", { name: /^Edit / }).click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("dialog")).toContainText("Choose an organization");
    await page.getByLabel("Organization").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test.describe("contacts", () => {
  test("add with an organization, search by name, email and organization, edit, delete", async ({ page, request }) => {
    const [org] = await api(request, "/organizations");
    await page.goto("/contacts");
    await page.getByRole("button", { name: "Add contact" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
    await expect(page.getByRole("dialog")).toContainText("This is required");
    await expect(page.getByRole("dialog")).toContainText("Choose an organization");
    await page.getByLabel("First name").fill("Quentin");
    await page.getByLabel("Last name").fill("Zimmerman");
    await page.getByLabel("Organization").selectOption({ label: org.name });
    await page.getByLabel("Status", { exact: true }).selectOption("customer");
    await page.getByLabel(/Email/).fill("quentin@zimmerman.test");
    await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    for (const q of ["quentin zimmerman", "ZIMMERMAN.TEST", org.name]) {
      await page.getByRole("searchbox").fill(q);
      await expect(rowOf(page, "Quentin Zimmerman")).toHaveCount(1);
    }
    await page.getByRole("searchbox").fill("");
    await sortButton(page, "Name").click();
    const names = await nameColumn(page);
    expect(names).toEqual([...names].sort(sameOrder));

    await page.reload();
    await page.getByRole("searchbox").fill("zimmerman");
    await rowOf(page, "Quentin Zimmerman").getByRole("button", { name: "Edit Quentin Zimmerman" }).click();
    await page.getByLabel("Job title").fill("Chief Tester");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.reload();
    await page.getByRole("searchbox").fill("zimmerman");
    await expect(rowOf(page, "Chief Tester")).toHaveCount(1);

    await rowOf(page, "Quentin").getByRole("button", { name: /^Delete / }).click();
    await expect(page.getByRole("alertdialog")).toContainText("activities");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.reload();
    await page.getByRole("searchbox").fill("zimmerman");
    await expect(page.locator("table.data tbody tr")).toHaveCount(0);
  });

  test("deleting a contact deletes its activities and keeps its deals", async ({ page, request }) => {
    const deals = await api(request, "/deals");
    const contactId = deals.find((d: any) => d.contact_id && d.stage === "proposal").contact_id;
    const impact = await api(request, `/contacts/${contactId}/delete-impact`);
    const contact = await api(request, `/contacts/${contactId}`);
    await page.goto("/contacts");
    await page.getByRole("searchbox").fill(contact.email);
    await rowOf(page, contact.name).getByRole("button", { name: `Delete ${contact.name}` }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(`Their ${impact.activities} ${impact.activities === 1 ? "activity" : "activities"} will be deleted.`);
    await expect(dialog).toContainText(`Their ${impact.deals} deal${impact.deals === 1 ? "" : "s"} will be kept with no main contact.`);
    const dealsBefore = (await api(request, "/deals")).length;
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(await api(request, "/deals")).toHaveLength(dealsBefore);
    expect((await api(request, "/deals")).filter((d: any) => d.contact_id === contactId)).toHaveLength(0);
  });
});

test.describe("deals", () => {
  test("add, search by name and organization, sort, edit and delete", async ({ page, request }) => {
    const [org] = await api(request, "/organizations");
    await page.goto("/deals");
    await page.getByRole("button", { name: "Add deal" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
    await expect(page.getByRole("dialog")).toContainText("This is required");
    await page.getByLabel("Deal name").fill("Zeppelin contract");
    await page.getByLabel("Organization").selectOption({ label: org.name });
    await page.getByLabel("Stage").selectOption("proposal");
    await expect(page.getByLabel("Probability (%)")).toHaveValue("35");
    await page.getByLabel("Value (US$)").fill("12,500");
    await page.getByLabel(/Expected close date/).fill("2027-03-15");
    await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("searchbox").fill("zeppelin");
    const row = rowOf(page, "Zeppelin contract");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("$12,500");
    await expect(row).toContainText("Proposal");
    await expect(row).toContainText("35%");
    await expect(row).toContainText("Mar 15, 2027");
    await page.getByRole("searchbox").fill(org.name);
    await expect(rowOf(page, "Zeppelin contract")).toHaveCount(1);
    await page.getByRole("searchbox").fill("");

    // Numeric and date columns sort as numbers and dates
    await sortButton(page, "Value").click();
    const values = (await page.locator("table.data tbody tr td:nth-child(5)").allInnerTexts()).map((t) => Number(t.replace(/[$,]/g, "")));
    expect(values).toEqual([...values].sort((a, b) => a - b));
    await sortButton(page, "Value").click();
    const desc = (await page.locator("table.data tbody tr td:nth-child(5)").allInnerTexts()).map((t) => Number(t.replace(/[$,]/g, "")));
    expect(desc).toEqual([...desc].sort((a, b) => b - a));

    await page.reload();
    await page.getByRole("searchbox").fill("zeppelin");
    await rowOf(page, "Zeppelin").getByRole("button", { name: "Edit Zeppelin contract" }).click();
    await page.getByLabel("Value (US$)").fill("20000.50");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.reload();
    await page.getByRole("searchbox").fill("zeppelin");
    await expect(rowOf(page, "Zeppelin")).toContainText("$20,001");

    await rowOf(page, "Zeppelin").getByRole("button", { name: "Delete Zeppelin contract" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("It has no activities.");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.reload();
    await page.getByRole("searchbox").fill("zeppelin");
    await expect(page.locator("table.data tbody tr")).toHaveCount(0);
  });

  test("the contact picker lists only the organization's contacts, and a late deal stands out", async ({ page, request }) => {
    const deals = await api(request, "/deals");
    const lateCount = (await api(request, "/dashboard")).late_deals;
    await page.goto("/deals");
    await expect(page.locator("table.data .late")).toHaveCount(lateCount);
    await page.getByRole("button", { name: "Add deal" }).first().click();
    await expect(page.getByLabel(/Main contact/)).toBeDisabled();
    const orgId = deals[0].organization_id;
    await page.getByLabel("Organization").selectOption(String(orgId));
    const options = await page.getByLabel(/Main contact/).locator("option").allInnerTexts();
    const expected = (await api(request, "/contacts")).filter((c: any) => c.organization_id === orgId).map((c: any) => c.name);
    expect(options.slice(1).sort()).toEqual(expected.sort());
  });
});

test.describe("starting over", () => {
  test("the reset brings back the sample data, and an empty start gives empty screens with a working Add", async ({ page }) => {
    await page.goto("/organizations");
    await expect(page.locator("table.data tbody tr")).toHaveCount(25);
    resetData(true);
    for (const [section, add] of [["Organizations", "Add organization"], ["Contacts", "Add contact"], ["Deals", "Add deal"]] as const) {
      await page.reload();
      await go(page, section);
      await expect(page.getByText(`No ${section.toLowerCase()} yet`)).toBeVisible();
      await expect(page.getByRole("button", { name: add })).toHaveCount(2);
    }
    await page.goto("/");
    await expect(page.getByTestId("kpi-open-value")).toHaveText("$0");
    await go(page, "Pipeline");
    await expect(page.getByTestId("deal-card")).toHaveCount(0);

    await go(page, "Organizations");
    await page.getByRole("button", { name: "Add organization" }).first().click();
    await page.getByLabel("Name").fill("My first customer");
    await page.getByRole("dialog").getByRole("button", { name: "Add organization" }).click();
    await expect(rowOf(page, "My first customer")).toHaveCount(1);

    resetData();
    await page.reload();
    await expect(page.locator("table.data tbody tr")).toHaveCount(25);
  });
});
