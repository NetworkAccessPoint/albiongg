import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("changing calculators keeps inputs and the live result links to details", async ({
  page,
}) => {
  await page.goto("/market");
  const qty = page.getByLabel("최초 제련 수량");
  await expect(qty).toBeInViewport();
  await qty.fill("321");
  const price = page.getByLabel("원재료 단가", { exact: true });
  const profit = page.getByRole("link", { name: /제련 순이익/ });
  const before = await profit.innerText();
  await price.fill("12345");
  await expect(profit).not.toHaveText(before);
  await profit.click();
  await expect(
    page.getByRole("heading", { name: /제련 결과/ }),
  ).toBeInViewport();
  await page.getByRole("button", { name: "제작 계산기", exact: true }).click();
  await expect(page.getByRole("link", { name: /제작 순이익/ })).toBeVisible();
  await page.getByRole("button", { name: "제련 계산기", exact: true }).click();
  await expect(qty).toHaveValue("321");
  await expect(price).toHaveValue("12345");
});

test("mobile ingredient prices and totals fit side by side", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/market");
  for (const name of ["제련 계산기", "제작 계산기", "인챈트 손익"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const table = page.locator("main table:visible").first();
    expect(
      await table.evaluate(
        (t) =>
          t.getBoundingClientRect().right <= innerWidth &&
          t.parentElement!.scrollWidth <= t.parentElement!.clientWidth + 1,
      ),
    ).toBe(true);
  }
});

test("gold loads on demand and reports a server error without showing stale prices", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/market/gold?*", async (route) => {
    requests.push(route.request().url());
    if (requests.length === 2) {
      const points = [7100, 7200].map((price, i) => ({
        price,
        timestamp: new Date(2026, 1, 1, i).toISOString(),
      }));
      return route.fulfill({ json: { ok: true, data: { points } } });
    }
    await route.fulfill({ status: 503, json: { ok: false } });
  });
  await page.goto("/market?region=europe");
  expect(requests).toHaveLength(0);
  await page.getByRole("button", { name: "골드 · 포트폴리오" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "골드 시세",
  );
  expect(requests[0]).toContain("region=europe");
  await page.getByRole("button", { name: "다시 조회" }).click();
  const unitPrice = page.getByLabel("1골드당 실버 단가");
  await expect(unitPrice).toHaveValue("7200");
  await expect(page.getByText(/2시간 이상 지난 시세/)).toBeVisible();
  await page
    .locator("#market-tools")
    .getByRole("button", { name: "아시아" })
    .click();
  await expect(unitPrice).toHaveValue("");
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  expect(requests[2]).toContain("region=asia");
});

test("gold balances use remaining cost and separate server ledgers", async ({ page }) => {
  await page.route("**/api/market/gold?*", route => route.fulfill({json:{ok:true,data:{points:
    [390,400].map((price,i)=>({price,timestamp:new Date(2026,0,1,i).toISOString()}))}}}));
  await page.goto("/market");
  const click = (name: string) => page.getByRole("button",{name,exact:true}).click();
  await click("골드 · 포트폴리오");
  const book = page.locator("#portfolio");
  for(const [side, price] of [["매수","100"],["매도","120"],["매수","300"]]) {
    await click(side);
    await page.getByLabel("골드 수량").fill("100");
    await page.getByLabel("1골드당 실버 단가").fill(price);
    await click("거래 추가");
  }
  await expect(book).toContainText("+10,000");
  await expect(book).toContainText("+33.33%");
  await click("매도");
  await page.getByLabel("골드 수량").fill("101");
  await click("거래 추가");
  await expect(book).toContainText("보유 수량");
  await click("유럽");
  await expect(book.locator("tbody tr")).toHaveCount(0);
  await click("아시아");
  await expect(book.locator("tbody tr")).toHaveCount(3);
});

test("two gold tabs preserve both trades", async ({ page, context }) => {
  await context.route("**/api/market/gold?*", r => r.fulfill({json:{ok:true,data:{points:
    [390,400].map((price,i)=>({price,timestamp:new Date(2026,0,1,i).toISOString()}))}}}));
  const other = await context.newPage();
  for (const p of [page,other]) {
    await p.goto("/market");
    await p.getByRole("button", {name:"골드 · 포트폴리오"}).click();
    await expect(p.getByLabel("1골드당 실버 단가")).toHaveValue("400");
  }
  await page.getByRole("button", {name:"거래 추가"}).click();
  await expect(other.locator("#portfolio tbody tr")).toHaveCount(1);
  await other.getByRole("button", {name:"거래 추가"}).click();
  await expect(page.locator("#portfolio tbody tr")).toHaveCount(2);
});
