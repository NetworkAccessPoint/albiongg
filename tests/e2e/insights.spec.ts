import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("balance notes open matching guides and link back", async ({page}) => {
  await page.goto("/updates?kind=밸런스");
  await page.getByRole("link", {name:"활 계열 가이드 빌드 →"}).first().click();
  await expect(page.getByText(/활 계열 가이드 빌드 [1-9]/)).toBeVisible();
  await page.getByRole("link", {name:/2026-02-23 · 활/}).first().click();
  await expect(page.getByText(/15초 → 10초/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a profile switches between 7 and 30 day samples", async ({page}) => {
  test.skip(!process.env.TEST_CHARACTER);
  await page.goto("/characters/asia/" + encodeURIComponent(process.env.TEST_CHARACTER!) + "#analysis");
  const group = page.getByRole("group",{name:"전투 추이 기간"});
  await expect(group.getByText("7일")).toHaveAttribute("aria-pressed","true");
  await group.getByText("30일").click();
  await expect(page.getByText("30일 전",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:/킬 \/ .*데스/}).first().click();
  await expect(page.locator("#analysis [aria-live=polite]").first()).toContainText("데스");
});

test("gear trends can be filtered independently of the build list", async ({page}) => {
  await page.goto("/builds");
  await page.getByText("장비별 사용률 · 킬 비율 · 메타 변화").click();
  await page.getByLabel("장비 부위").selectOption("머리");
  await page.getByLabel("장비 정렬").selectOption("change");
  await expect(page.locator("details[open] table tbody a").first()).toHaveAttribute("href",/^\/items\?id=T6_HEAD/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("direct rivals open the selected pair", async ({page,baseURL}) => {
  test.skip(!baseURL?.startsWith("http://127.0.0.1:") || !process.env.TEST_RIVAL);
  await page.goto("/battles?region=asia&guild=example");
  const stats = page.getByRole("region",{name:"길드 기간 통계"});
  await stats.locator("summary").filter({hasText:"Rival"}).click();
  await stats.getByRole("link",{name:"#537616319"}).click();
  await expect(page.locator('[aria-label="기준 길드"] option:checked')).toContainText("Example");
  await expect(page.locator('[aria-label="비교 길드"] option:checked')).toContainText("Rival");
});
