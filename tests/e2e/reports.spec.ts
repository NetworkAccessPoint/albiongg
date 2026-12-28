import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("character history is first and equipment is keyboard accessible", async ({
  page,
}) => {
  test.skip(
    !process.env.TEST_CHARACTER,
    "Requires a public Asia character with recent events",
  );
  await page.goto(
    "/live?region=asia&q=" + encodeURIComponent(process.env.TEST_CHARACTER!),
  );
  const history = page.getByRole("tab", { name: "최근 전적" }).first();
  await expect(history).toBeInViewport();
  await history.press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: "주요 전투" }).first(),
  ).toBeFocused();
  await page.keyboard.press("End");
  await expect(
    page.getByRole("heading", { name: "교전 당시 장비" }).first(),
  ).toBeVisible();
  await history.click();
  await expect(
    page.getByRole("heading", { name: "교전 당시 장비" }),
  ).toHaveCount(0);
});

test("battle shortcuts remain usable after jumping to rankings", async ({
  page,
}) => {
  await page.goto("/battles?region=asia&id=537616319");
  const nav = page.getByRole("navigation", { name: "전투 분석 바로가기" });
  await expect(nav).toBeInViewport();
  await nav.getByText("랭킹").click();
  await expect(
    page.getByRole("heading", { name: /플레이어 랭킹/ }),
  ).toBeInViewport();
  await expect(nav).toBeInViewport();
  await nav.getByText("맞대결").click();
  await expect(
    page.getByRole("heading", { name: "길드 맞대결", exact: true }),
  ).toBeInViewport();
});

test("battle list offers details and selection without sideways scrolling", async ({
  page,
}) => {
  await page.goto("/battles");
  const row = page.locator("tbody tr").first();
  await expect(row.getByRole("link")).toBeInViewport();
  await row.getByRole("checkbox").check();
  await expect(page.getByText("1 / 5 선택")).toBeVisible();
  await page.locator("tbody tr").nth(1).getByRole("checkbox").check();
  await expect(
    page.getByRole("button", { name: "2개 합산 분석" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "선택 해제" }).click();
  await expect(page.getByText("0 / 5 선택")).toBeVisible();
});
