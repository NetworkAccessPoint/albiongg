import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("guide opens its equipment in the builder", async ({ page }) => {
  await page.goto("/builds");
  await expect(page.getByLabel("메타 빌드 검색")).toBeInViewport();
  await expect(page.getByText(/10건 미만의 표본/)).toBeVisible();
  await page.getByRole("button", { name: /콘텐츠 가이드/ }).click();
  await page.getByLabel("빌드 검색").fill("섀도우콜러");
  await page.getByRole("link", { name: "빌더에서 편집" }).first().click();
  await expect(page).toHaveURL(/w=T8_MAIN_CURSEDSTAFF_AVALON/);
  await expect(
    page.getByRole("button", { name: "주무기 선택", exact: true }),
  ).toContainText("8.0");
});

test("mobile slot picker returns to gear and resets search", async ({
  page,
}) => {
  await page.goto("/builder");
  const weapon = page.getByRole("button", { name: "주무기 선택", exact: true });
  await weapon.click();
  const picker = page.getByRole("dialog");
  await picker.getByLabel("아이템 박스 검색").fill("카빙");
  await expect(picker.getByRole("button", { name: "조각용 소드", exact: true })).toBeVisible();
  await picker.getByLabel("아이템 박스 검색").fill("섀도우콜러");
  await picker.getByRole("button", { name: "섀도우콜러", exact: true }).click();
  await expect(picker).not.toBeVisible();
  await expect(weapon).toBeFocused();
  await page.getByRole("button", { name: "머리 선택", exact: true }).click();
  await expect(picker.getByLabel("아이템 박스 검색")).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(picker).not.toBeVisible();
});

test("clipboard failure leaves a reusable link with an empty slot", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("blocked");
        },
      },
    }),
  );
  await page.goto("/builder");
  await page.getByRole("button", { name: "해제", exact: true }).click();
  await page.getByRole("button", { name: "공유 링크 복사" }).click();
  const url = await page.getByLabel("공유 주소").inputValue();
  await page.goto(url);
  await expect(page.getByText("장착된 아이템 없음")).toBeVisible();
});

test("desktop drag and drop preserves the configured tier when shared", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await page.goto("/builder?w=T7_MAIN_AXE@2");
  await page.getByLabel("아이템 박스 검색").fill("섀도우콜러");
  const weapon = page.getByRole("button", { name: "주무기 선택", exact: true });
  await page
    .getByRole("button", { name: "섀도우콜러", exact: true })
    .dragTo(weapon);
  await expect(weapon).toContainText("7.2");
  await page.getByRole("button", { name: "공유 링크 복사" }).click();
  await expect(page.getByText("공유 링크 복사됨!")).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(url).searchParams.get("w")).toBe(
    "T7_MAIN_CURSEDSTAFF_AVALON@2",
  );
});
