import { expect, test } from "@playwright/test";

test("vertical slice: search -> profile -> playstyle analysis", async ({
  page,
}) => {
  // 1. Landing page character search
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /알비온 전투 기록실/ }),
  ).toBeVisible();

  await page.fill("#character-search-input", "KaelenVane");
  await page.getByRole("button", { name: "캐릭터 검색" }).click();

  const resultLink = page.getByTestId("character-result-KaelenVane");
  await expect(resultLink).toBeVisible();
  await resultLink.click();

  // 2. Character profile page
  await expect(page).toHaveURL(/\/characters\/asia\/KaelenVane/);
  await expect(page.getByRole("heading", { name: "KaelenVane" })).toBeVisible();
  await expect(
    page.getByText("Ironbound Vanguard", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/최근 14일 기준/).first()).toBeVisible();
  await expect(page.getByTestId("missing-data-warnings")).toContainText(
    "데이터 부족",
  );
  await expect(page.getByTestId("analysis-evidence")).toContainText(
    "sig_primary_weapon_preference",
  );

  await page.getByTestId("open-analysis").click();
  await expect(page.locator("#analysis")).toBeInViewport();
  await page.goto("/characters/asia/KaelenVane/coach");
  await expect(page).toHaveURL(/KaelenVane#analysis$/);
  await expect(page.getByText("예시 플레이 성향")).toBeVisible();
});
