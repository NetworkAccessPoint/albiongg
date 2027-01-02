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
  await row.locator("td").nth(2).evaluate(cell => {
    cell.textContent = "[RCDF] WARDGUARD, [EzWin] AAAAA, EXL NEMESIS, Another long guild";
  });
  await expect(row.getByRole("link")).toBeInViewport({ ratio: 1 });
  await row.getByRole("checkbox").check();
  await expect(page.getByText("1 / 5 선택")).toBeVisible();
  await page.locator("tbody tr").nth(1).getByRole("checkbox").check();
  await expect(
    page.getByRole("button", { name: "2개 합산 분석" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "선택 해제", exact: true }).click();
  await expect(page.getByText("0 / 5 선택")).toBeVisible();
});

test("battle selection follows page links and direct jumps within one result set", async ({ page }) => {
  await page.goto("/battles");
  const results = page.locator("#battle-results");
  const boxes = results.getByRole("checkbox");
  const nav = results.getByRole("navigation", { name: "전투 목록 페이지" });
  await expect(page.getByTestId("battle-coverage")).toContainText("마지막 갱신");
  const firstId = (await boxes.first().getAttribute("aria-label"))!.match(/\d+/)![0];
  await boxes.first().check();
  await expect(results.getByText("1 / 5 선택")).toBeVisible();
  await nav.getByRole("link", { name: "다음 페이지" }).click();
  await expect(nav.locator('[aria-current="page"]')).toHaveText("2");
  await expect(results.getByText("1 / 5 선택")).toBeVisible();
  for (let i = 0; i < 4; i++) await boxes.nth(i).check();
  await expect(boxes.nth(4)).toBeDisabled();
  await nav.getByLabel("이동할 페이지").fill("1");
  await nav.getByRole("button", { name: "이동" }).click();
  await expect(nav.locator('[aria-current="page"]')).toHaveText("1");
  await expect(boxes.first()).toBeChecked();
  await expect(results.getByRole("button", { name: "5개 합산 분석" })).toBeVisible();
  await results.getByRole("button", { name: `전투 ${firstId} 선택 해제` }).click();
  await expect(boxes.first()).not.toBeChecked();
  await results.getByRole("button", { name: "선택 해제", exact: true }).click();
  await nav.getByRole("link", { name: "다음 페이지" }).click();
  await expect(nav.locator('[aria-current="page"]')).toHaveText("2");
  await expect(results.getByText("0 / 5 선택")).toBeVisible();
  await expect(boxes.first()).not.toBeChecked();
});

test("guild totals cover the entire search and separate direct opponents", async ({ page, baseURL }) => {
  const name = baseURL?.startsWith("http://127.0.0.1:") ? "example" : "Bonjour";
  await page.goto("/battles?region=asia&guild=" + name);
  const stats = page.getByRole("region", {name: "길드 기간 통계"});
  await expect(stats).toContainText("참여율");
  await expect(stats).toContainText("직접 교전");
  const totals = await stats.innerText();
  await page.getByRole("link", {name:"다음 페이지"}).click();
  await expect(page.locator('nav[aria-label="전투 목록 페이지"] [aria-current]')).toHaveText("2");
  expect(await stats.innerText()).toBe(totals);
});

test("partial battle report identifies missing IDs and restores the filtered list", async ({page}) => {
  await page.goto("/battles?region=asia&guild=Bonjour&page=2&sort=totalfame&ids=541888473,999999999999");
  await expect(page.getByRole("alert").filter({hasText:"999999999999"})).toBeVisible();
  const back = page.getByRole("link", {name:"← 전투 목록"});
  await expect(back).toHaveAttribute("href", /guild=Bonjour.*page=2/);
  const total = (await page.locator('select[aria-label="조합 분석 대상"] option[value="all"]').first().innerText()).match(/\d+/)![0];
  await expect(page.locator(".battle-report").first()).toContainText("참가 " + total + "명");
});

test("playstyle report keeps evidence on retry failure and supports manual copy", async ({ page }) => {
  test.skip(!process.env.TEST_CHARACTER, "Requires a public Asia character");
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  let attempts = 0;
  await page.route("**/api/characters/ai-analyze", route => route.fulfill({
    json: { ok: true, data: {
      model: attempts++ ? "summary" : "test",
      cachedAt: "2026-12-29T12:00:00.000Z",
      report: { title: "분석 검증", summary: "관측 기록 요약", limits: "표본 한정",
        insights: [{ topic: "장비", evidence: "equipment", observation: "배틀액스 8회" }] },
    } },
  }));
  await page.goto("/characters/asia/" + encodeURIComponent(process.env.TEST_CHARACTER!) + "#analysis");
  await expect(page.getByRole("heading", { name: "전적 비교 · 7일과 30일" })).toBeVisible();
  await page.getByRole("button", { name: /^(AI 분석 시작|다시 분석)$/ }).click();
  await expect(page.getByRole("heading", { name: "분석 검증" })).toBeVisible();
  await expect(page.getByText(/분석 시각.*한국 시간/)).toBeVisible();
  await page.getByRole("button", { name: "다시 분석" }).click();
  await expect(page.getByText(/기존 분석을 유지합니다/)).toBeVisible();
  await page.getByRole("button", { name: "분석 결과 복사" }).click();
  await expect(page.getByLabel("직접 복사할 분석 결과")).toHaveValue(/배틀액스 8회/);
});
