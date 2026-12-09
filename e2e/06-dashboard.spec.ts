import { api, expect, go, money, test, today } from "./fixtures";

test("the figures match the data", async ({ page, request }) => {
  const [deals, d] = [await api(request, "/deals"), await api(request, "/dashboard")];
  const open = deals.filter((x: any) => !["won", "lost"].includes(x.stage));
  const t = await today(request);
  const month = t.slice(0, 7);
  const wonThisMonth = deals.filter((x: any) => x.stage === "won" && x.close_date.startsWith(month));

  await page.goto("/");
  await expect(page.getByTestId("kpi-open-value")).toHaveText(money(open.reduce((s: number, x: any) => s + x.value, 0)));
  // Expected revenue uses each deal's own probability
  await expect(page.getByTestId("kpi-expected")).toHaveText(money(open.reduce((s: number, x: any) => s + (x.value * x.probability) / 100, 0)));
  await expect(page.getByTestId("kpi-won-revenue")).toHaveText(money(wonThisMonth.reduce((s: number, x: any) => s + x.value, 0)));
  await expect(page.getByTestId("kpi-won-count")).toHaveText(String(wonThisMonth.length));

  for (const f of d.funnel) await expect(page.getByTestId(`funnel-${f.stage}`)).toContainText(money(f.value));
  await expect(page.locator(".recharts-area-curve")).toHaveCount(1);
  await expect(page.locator(".recharts-bar-rectangle")).toHaveCount(12);
});

test("marking a deal Won and adding a follow-up show up on the dashboard", async ({ page, request }) => {
  const before = await api(request, "/dashboard");
  const deal = (await api(request, "/deals")).find((x: any) => x.stage === "negotiation");
  await page.goto("/pipeline");
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption("won");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("activity").first()).toContainText("Moved from Negotiation to Won");

  await go(page, "Dashboard");
  await expect(page.getByTestId("kpi-won-revenue")).toHaveText(money(before.won_this_month + deal.value));
  await expect(page.getByTestId("kpi-won-count")).toHaveText(String(before.deals_won_this_month + 1));
  await expect(page.getByTestId("kpi-open-value")).toHaveText(money(before.open_value - deal.value));

  const contact = (await api(request, "/contacts"))[0];
  const t = await today(request);
  await request.post("/api/activities", { data: { type: "call", contact_id: contact.id, description: "Fresh follow-up", occurred_at: t, follow_up_date: t } });
  await page.reload();
  await expect(page.getByTestId("follow-up").filter({ hasText: "Fresh follow-up" })).toHaveCount(1);
});
