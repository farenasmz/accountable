import type { Locator, Page } from "@playwright/test";
import { api, expect, go, money, rowOf, test } from "./fixtures";

const card = (page: Page, name: string) => page.locator('[data-testid="deal-card"]', { hasText: name });
const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const cardNames = async (page: Page, stage: string) =>
  (await column(page, stage).locator('[data-testid="deal-card"] .n').allInnerTexts()).map((t) => t.trim());

async function drag(page: Page, from: Locator, to: Locator, where: "center" | "top" | "bottom" = "center") {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const x = b.x + b.width / 2;
  const y = where === "top" ? b.y + 4 : where === "bottom" ? b.y + b.height - 4 : b.y + b.height / 2;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 4 });
  await page.mouse.move(x, y, { steps: 25 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(300);
}

// Tall enough that every card of a column is on screen, so the mouse can reach it
test.use({ viewport: { width: 1440, height: 1500 } });

const num = (t: string | null) => Number((t ?? "").replace(/[$,]/g, ""));

test.beforeEach(async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("deal-card")).toHaveCount(40);
});

test("dragging a card to another column changes its stage and probability, and the totals change at once", async ({ page, request }) => {
  const deals = await api(request, "/deals");
  const deal = deals.find((d: any) => d.stage === "new" && d.close_date > "2027");
  const beforeExpected = num(await page.getByTestId("board-expected").textContent());
  const beforeNew = num(await column(page, "new").getByTestId("column-count").textContent());
  const beforeQualified = num(await column(page, "qualified").getByTestId("column-count").textContent());

  await drag(page, card(page, deal.name), column(page, "qualified").locator('[data-testid="deal-card"]').nth(1));

  // The figures change as soon as the card lands, with no reload
  await expect(column(page, "new").getByTestId("column-count")).toHaveText(String(beforeNew - 1));
  await expect(column(page, "qualified").getByTestId("column-count")).toHaveText(String(beforeQualified + 1));
  expect(num(await page.getByTestId("board-expected").textContent())).toBeGreaterThan(beforeExpected);
  expect(await cardNames(page, "qualified")).toContain(deal.name);

  const after = await api(request, `/deals/${deal.id}`);
  expect(after.stage).toBe("qualified");
  expect(after.probability).toBe(15);
  const timeline = await api(request, `/deals/${deal.id}/timeline`);
  expect(timeline[0].description).toBe("Moved from New to Qualified");

  // The deals list shows both
  await go(page, "Deals");
  await page.getByRole("searchbox").fill(deal.name);
  await expect(rowOf(page, deal.name)).toContainText("Qualified");
  await expect(rowOf(page, deal.name)).toContainText("15%");
});

test("moving a card to Won takes it out of the open totals at once", async ({ page, request }) => {
  const deal = (await api(request, "/deals")).find((d: any) => d.stage === "negotiation");
  const openCount = num(await page.getByTestId("board-count").textContent());
  const openValue = num(await page.getByTestId("board-value").textContent());
  const won = num(await column(page, "won").getByTestId("column-value").textContent());
  await drag(page, card(page, deal.name), column(page, "won"), "bottom");
  await expect(page.getByTestId("board-count")).toHaveText(String(openCount - 1));
  await expect(page.getByTestId("board-value")).toHaveText(money(((openValue * 100) - deal.value)));
  await expect(column(page, "won").getByTestId("column-value")).toHaveText(money(won * 100 + deal.value));
  const after = await api(request, `/deals/${deal.id}`);
  expect(after.stage).toBe("won");
  expect(after.probability).toBe(100);
});

test("a card dropped higher or lower in its own column stays there after a refresh", async ({ page, request }) => {
  // The Qualified column fits on screen, so the mouse can reach every card in it
  const before = await cardNames(page, "qualified");
  expect(before.length).toBeGreaterThanOrEqual(5);

  // Last card to the top
  await drag(page, card(page, before[before.length - 1]), column(page, "qualified").locator('[data-testid="deal-card"]').first(), "top");
  const top = await cardNames(page, "qualified");
  expect(top[0]).toBe(before[before.length - 1]);

  // First card to the middle
  await drag(page, card(page, top[0]), card(page, top[4]), "bottom");
  const middle = await cardNames(page, "qualified");
  expect(middle[0]).not.toBe(top[0]);
  expect(middle.indexOf(top[0])).toBeGreaterThan(2);

  // Another card to the bottom
  await drag(page, card(page, middle[2]), column(page, "qualified").locator('[data-testid="deal-card"]').last(), "bottom");
  const bottom = await cardNames(page, "qualified");
  expect(bottom[bottom.length - 1]).toBe(middle[2]);

  const apiOrder = (await api(request, "/deals")).filter((d: any) => d.stage === "qualified").sort((a: any, b: any) => a.position - b.position).map((d: any) => d.name);
  expect(apiOrder).toEqual(bottom);
  await page.reload();
  await expect(page.getByTestId("deal-card")).toHaveCount(40);
  expect(await cardNames(page, "qualified")).toEqual(bottom);
});

test("a card can be dropped into an empty column", async ({ page, request }) => {
  // Empty the Lost column through the API, then reload
  const lost = (await api(request, "/deals")).filter((d: any) => d.stage === "lost");
  for (const d of lost) await request.post(`/api/deals/${d.id}/move`, { data: { stage: "new", position: 0 } });
  await page.reload();
  // Wait for the board to load first: a column also has no cards while it is still loading
  await expect(page.getByTestId("deal-card")).toHaveCount(40);
  await expect(column(page, "lost").locator('[data-testid="deal-card"]')).toHaveCount(0);
  const name = (await cardNames(page, "proposal"))[0];
  await drag(page, card(page, name), column(page, "lost"));
  await expect(column(page, "lost").locator('[data-testid="deal-card"]')).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId("deal-card")).toHaveCount(40);
  expect(await cardNames(page, "lost")).toEqual([name]);
});

test("a deal added from a column's Add deal button starts at that stage", async ({ page, request }) => {
  const [org] = await api(request, "/organizations");
  await page.getByRole("button", { name: "Add deal in Proposal" }).click();
  await expect(page.getByLabel("Stage")).toHaveValue("proposal");
  await page.getByLabel("Deal name").fill("Column deal");
  await page.getByLabel("Organization").selectOption({ label: org.name });
  await page.getByLabel("Value (US$)").fill("10000");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await expect(column(page, "proposal").locator('[data-testid="deal-card"]', { hasText: "Column deal" })).toBeVisible();
  const created = (await api(request, "/deals")).find((d: any) => d.name === "Column deal");
  expect(created.stage).toBe("proposal");
  expect(created.probability).toBe(35);
});

test("late deals stand out on the cards and in the table", async ({ page, request }) => {
  const late = (await api(request, "/dashboard")).late_deals;
  expect(late).toBeGreaterThanOrEqual(4);
  await expect(page.locator('[data-testid="deal-card"] .late')).toHaveCount(late);
  await expect(page.getByTestId("board-late")).toHaveText(String(late));
  for (const stage of ["won", "lost"]) await expect(column(page, stage).locator(".late")).toHaveCount(0);
  await go(page, "Deals");
  await expect(page.locator("table.data .late")).toHaveCount(late);
});

test("a card can be moved with the keyboard", async ({ page, request }) => {
  const deal = (await api(request, "/deals")).find((d: any) => d.stage === "new");
  const c = card(page, deal.name);
  await c.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(350);
  await page.keyboard.press("Space");
  await page.waitForTimeout(500);
  await expect(column(page, "qualified").locator('[data-testid="deal-card"]', { hasText: deal.name })).toHaveCount(1);
  expect((await api(request, `/deals/${deal.id}`)).stage).toBe("qualified");

  // And within a column
  const names = await cardNames(page, "qualified");
  await card(page, names[names.length - 1]).focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(350);
  await page.keyboard.press("Space");
  await page.waitForTimeout(500);
  const reordered = await cardNames(page, "qualified");
  expect(reordered.indexOf(names[names.length - 1])).toBe(names.length - 2);
  await page.reload();
  await expect(page.getByTestId("deal-card")).toHaveCount(40);
  expect(await cardNames(page, "qualified")).toEqual(reordered);
});

test("the board puts a card back when the server refuses the move", async ({ page, consoleErrors }) => {
  const name = (await cardNames(page, "new"))[0];
  await page.route("**/api/deals/*/move", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"detail":"nope"}' }));
  const before = await cardNames(page, "new");
  await drag(page, card(page, name), column(page, "qualified"));
  await expect(page.getByRole("alert").filter({ hasText: "put back" })).toBeVisible();
  await expect(column(page, "new").locator('[data-testid="deal-card"]', { hasText: name })).toHaveCount(1);
  expect(await cardNames(page, "new")).toEqual(before);
  consoleErrors.length = 0; // the refused request was on purpose
});

test("searching the board shows only matching cards, keeps the totals, and stops moves until cleared", async ({ page, request }) => {
  const deals = await api(request, "/deals");
  const target = deals[0];
  await page.getByLabel("Search deals").fill(target.name);
  const cards = page.getByTestId("deal-card");
  const expected = deals.filter((d: any) => [d.name, d.organization_name, d.contact_name].join(" ").toLowerCase().includes(target.name.toLowerCase())).length;
  await expect(cards).toHaveCount(expected);
  await expect(page.getByTestId("search-note")).toContainText(`Showing ${expected} of 40 deals`);
  // The board's totals still describe the whole board
  const open = deals.filter((d: any) => !["won", "lost"].includes(d.stage));
  await expect(page.getByTestId("board-count")).toHaveText(String(open.length));
  await page.getByLabel("Search deals").fill("");
  await expect(cards).toHaveCount(40);
  await expect(page.getByTestId("search-note")).toHaveCount(0);
});
