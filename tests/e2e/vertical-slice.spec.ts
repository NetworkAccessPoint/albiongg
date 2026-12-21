import { expect, test } from "@playwright/test";

test("vertical slice: search -> profile -> coach -> saved build sheet -> feedback", async ({
  page,
}) => {
  // 1. Landing page character search
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /전투 기록을 해석하고/ }),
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

  // 3. Navigate to Coach page
  await page.getByTestId("start-coaching-cta").click();
  await expect(page).toHaveURL(/\/characters\/asia\/KaelenVane\/coach/);
  await expect(
    page.getByRole("heading", { name: /AI 빌드 코칭 — KaelenVane/ }),
  ).toBeVisible();

  // Submit coaching goal in Fake AI mode
  await page.fill(
    "#coach-goal-input",
    "미스트 솔로와 길드 소규모 로밍에 맞는 도끼 빌드를 난이도별로 추천해 주세요.",
  );
  await page.getByTestId("submit-coach-goal").click();

  // Verify schema-validated recommendation & mandatory evidence block
  await expect(page.getByTestId("recommendation-evidence-block")).toBeVisible();
  await expect(page.getByText(/추천 신뢰도/)).toBeVisible();
  await expect(page.getByText(/전투도끼 \(1H Battleaxe\)/).first()).toBeVisible();
  await expect(page.getByText(/곰발바닥 \(Bear Paws\)/).first()).toBeVisible();

  // 4. Save as versioned Build Sheet
  await page.getByTestId("save-build-sheet-button").click();
  await expect(page).toHaveURL(/\/build-sheets\/.+/);
  await expect(page.getByText(/장비 슬롯/).first()).toBeVisible();
  await expect(page.getByText(/스킬 세팅/).first()).toBeVisible();
  await expect(page.getByTestId("recommendation-evidence-block")).toBeVisible();
  await expect(page.getByText(/리비전 히스토리/)).toBeVisible();

  // 5. Submit helpful feedback and verify display
  await page.getByTestId("feedback-helpful-btn").click();
  await page.fill(
    "#feedback-comment",
    "E2E 검증: 솔로 및 소규모 빌드 구분이 명확합니다.",
  );
  await page.getByTestId("submit-feedback-btn").click();

  await expect(page.getByTestId("feedback-list")).toContainText(
    "E2E 검증: 솔로 및 소규모 빌드 구분이 명확합니다.",
  );
});
