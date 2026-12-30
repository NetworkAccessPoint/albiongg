import { expect, test } from "@playwright/test";

test("small screens can reach all sections without horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "전체 메뉴" });
  await menu.click();
  const dialog = page.getByRole("dialog", { name: "전체 메뉴" });
  await expect(dialog.getByRole("link")).toHaveCount(10);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await menu.click();
  await dialog.getByRole("link", { name: "빌드 빌더" }).click();
  await expect(page).toHaveURL(/\/builder$/);
  await expect(dialog).not.toBeVisible();
});

test("live search keeps its region and can be edited in place", async ({
  page,
}) => {
  await page.goto("/live?q=AlbionExample&region=asia");
  const input = page.getByLabel("정확한 캐릭터 이름");
  await expect(input).toHaveValue("AlbionExample", { timeout: 20000 });
  await expect(page.getByLabel("리전 선택")).toHaveValue("asia");
  await page.getByLabel("리전 선택").selectOption("europe");
  await input.fill("  AlbionTest  ");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/live\?q=AlbionTest&region=europe$/);
});

test("desktop navigation fits and home search still shows fixture profiles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "주요 메뉴" });
  await expect(nav.getByRole("link")).toHaveCount(4);
  expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.getByLabel("정확한 캐릭터 이름").fill("KaelenVane");
  await page.getByRole("button", { name: "캐릭터 검색" }).click();
  await expect(page.getByTestId("character-result-KaelenVane")).toBeVisible();
});

test("all-server lookup keeps the editable form and returns three independent results", async ({
  page,
}) => {
  await page.goto("/live?region=all&q=AlbionExample", { waitUntil: "commit" });
  await expect(page.getByLabel("정확한 캐릭터 이름")).toHaveValue(
    "AlbionExample",
  );
  await expect(page.getByLabel("리전 선택")).toHaveValue("all");
  await expect(page.locator(".character-report > .panel-surface")).toHaveCount(
    3,
    { timeout: 20000 },
  );
  await expect(page.locator(".character-report > [role=status]")).toHaveCount(
    0,
    { timeout: 20000 },
  );
});

test("back restores guide search and the reading position", async ({page}) => {
  await page.setViewportSize({width:375,height:812});
  await page.goto("/builds");
  await page.getByRole("button", {name:/콘텐츠 가이드/}).click();
  await page.getByLabel("빌드 검색").fill("섀도우콜러");
  const link = page.getByRole("link",{name:"빌더에서 편집"}).first();
  await link.evaluate(el => el.scrollIntoView({block:"center"}));
  const y = await page.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(80);
  await link.click();
  await expect(page).toHaveURL(/builder\?/);
  await page.goBack();
  await expect(page.getByLabel("빌드 검색")).toHaveValue("섀도우콜러");
  await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThan(60);
});

test("health checks storage without recording a visit", async ({request}) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
  expect(await res.json()).toMatchObject({app:"ok",database:"ok"});
});
