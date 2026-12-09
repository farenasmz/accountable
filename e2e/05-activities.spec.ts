import type { Page } from "@playwright/test";
import { addDays, api, expect, go, test, today } from "./fixtures";

async function logActivity(page: Page, o: { type: "note" | "call" | "email"; text: string; date?: string; followUp?: string }) {
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Type").selectOption(o.type);
  if (o.date) await page.getByLabel("Date", { exact: true }).fill(o.date);
  await page.getByLabel("What happened").fill(o.text);
  if (o.followUp) await page.getByLabel(/Follow-up date/).fill(o.followUp);
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
const timelineTexts = async (page: Page) => {
  await expect(page.getByTestId("activity").first()).toBeVisible();
  return page.locator('[data-testid="activity"] .tx').allInnerTexts();
};

test("logs a note, a call and an email on a contact and a deal, newest first in every timeline", async ({ page, request }) => {
  const deals = await api(request, "/deals");
  const deal = deals.find((d: any) => d.contact_id && d.stage === "proposal");
  const t = await today(request);

  await page.goto(`/contacts/${deal.contact_id}`);
  await logActivity(page, { type: "note", text: "Zed note on contact", date: addDays(t, -3) });
  await logActivity(page, { type: "call", text: "Zed call on contact", followUp: addDays(t, 3) });
  await logActivity(page, { type: "email", text: "Zed email on contact" });
  let texts = await timelineTexts(page);
  expect(texts.slice(0, 2)).toEqual(["Zed email on contact", "Zed call on contact"]); // newest first
  expect(texts.indexOf("Zed note on contact")).toBeGreaterThan(1); // older date sorts lower
  await expect(page.getByTestId("activity").filter({ hasText: "Zed call on contact" })).toContainText("Follow-up ·");

  await page.goto(`/deals/${deal.id}`);
  await logActivity(page, { type: "call", text: "Zed call on deal", followUp: addDays(t, 2) });
  await logActivity(page, { type: "note", text: "Zed note on deal" });
  texts = await timelineTexts(page);
  expect(texts.slice(0, 2)).toEqual(["Zed note on deal", "Zed call on deal"]);

  // The contact's timeline includes what was logged on their deal; the organization's has everything
  await page.goto(`/contacts/${deal.contact_id}`);
  texts = await timelineTexts(page);
  for (const s of ["Zed note on deal", "Zed call on deal", "Zed email on contact", "Zed note on contact"]) expect(texts).toContain(s);
  await page.goto(`/organizations/${deal.organization_id}`);
  texts = await timelineTexts(page);
  for (const s of ["Zed note on deal", "Zed email on contact", "Zed note on contact"]) expect(texts).toContain(s);
  expect(texts.indexOf("Zed note on deal")).toBeLessThan(texts.indexOf("Zed note on contact"));
});

test("activities can be edited and deleted", async ({ page, request }) => {
  const deal = (await api(request, "/deals")).find((d: any) => d.stage === "qualified");
  await page.goto(`/deals/${deal.id}`);
  await logActivity(page, { type: "note", text: "Editable note" });
  await page.getByRole("button", { name: "Edit activity: Editable note" }).click();
  await page.getByLabel("What happened").fill("Edited note");
  await page.getByLabel("Type").selectOption("email");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("activity").first()).toContainText("Edited note");
  await expect(page.getByTestId("activity").first()).toContainText("Email");
  await page.reload();
  await expect(page.getByTestId("activity").first()).toContainText("Edited note");
  await page.getByRole("button", { name: "Delete activity: Edited note" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Edited note")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Edited note")).toHaveCount(0);
});

test("stage changes appear in the timeline and cannot be edited", async ({ page, request }) => {
  const deal = (await api(request, "/deals")).find((d: any) => d.stage === "negotiation");
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption("won");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("100");
  await page.getByRole("button", { name: "Save changes" }).click();
  const first = page.getByTestId("activity").first();
  await expect(first).toContainText("Moved from Negotiation to Won");
  await expect(first.getByRole("button", { name: /Edit activity/ })).toHaveCount(0);
  await expect(first.getByRole("checkbox")).toHaveCount(0);

  // It also shows up in the dashboard's recent activity
  await go(page, "Dashboard");
  await expect(page.getByTestId("recent-activity").first()).toContainText("Moved from Negotiation to Won");
});

test("follow-ups show on the dashboard as overdue or upcoming until marked done", async ({ page, request }) => {
  const contact = (await api(request, "/contacts"))[0];
  const t = await today(request);
  await page.goto(`/contacts/${contact.id}`);
  await logActivity(page, { type: "call", text: "Zed overdue follow-up", date: addDays(t, -10), followUp: addDays(t, -2) });
  await logActivity(page, { type: "email", text: "Zed upcoming follow-up", followUp: addDays(t, 4) });
  await logActivity(page, { type: "note", text: "Zed far follow-up", followUp: addDays(t, 20) });

  await go(page, "Dashboard");
  const overdue = page.getByTestId("follow-up").filter({ hasText: "Zed overdue follow-up" });
  const upcoming = page.getByTestId("follow-up").filter({ hasText: "Zed upcoming follow-up" });
  await expect(overdue).toHaveClass(/overdue/);
  await expect(upcoming).not.toHaveClass(/overdue/);
  await expect(page.getByTestId("follow-up").filter({ hasText: "Zed far follow-up" })).toHaveCount(0); // beyond 7 days
  await expect(page.locator(".grp.overdue")).toBeVisible();

  await overdue.getByRole("checkbox").click();
  await expect(overdue).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("follow-up").filter({ hasText: "Zed overdue follow-up" })).toHaveCount(0);
  await expect(page.getByTestId("follow-up").filter({ hasText: "Zed upcoming follow-up" })).toHaveCount(1);
});
