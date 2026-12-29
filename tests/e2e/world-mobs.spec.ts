import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("world search reaches the full zone list and shows the selected route", async ({
  page,
}) => {
  await page.goto("/world");
  const main = page.getByRole("main");
  await expect(
    main.locator("#world-map svg[aria-label='월드맵']"),
  ).toBeInViewport();
  await expect(
    main.getByRole("button", { name: "내 위치 기반 추천" }),
  ).toHaveAttribute("aria-expanded", "false");
  await main.getByRole("button", { name: "구역 필터 탐색" }).click();
  const list = main.getByRole("region", { name: "구역 목록" });
  await expect(list.getByRole("button")).toHaveCount(418);
  const search = main.getByLabel("구역 검색");
  await search.fill("없는구역");
  await expect(main.getByText("일치하는 구역이 없습니다.")).toBeVisible();
  await main.getByRole("button", { name: "필터 초기화" }).click();
  await search.fill("마트록");
  await list
    .getByRole("button", { name: /Martlock / })
    .first()
    .click();
  await expect(
    main.getByRole("heading", { name: "Martlock", exact: true }),
  ).toBeInViewport();
  await expect(
    main.getByText("최단 이동 경로:", { exact: true }),
  ).toBeVisible();
  await main.getByRole("button", { name: "확대", exact: true }).click();
  await expect(
    main.getByRole("button", { name: "배율 초기화" }),
  ).not.toHaveText("100%");
  await main.getByRole("button", { name: "배율 초기화" }).click();
  await expect(main.getByRole("button", { name: "배율 초기화" })).toHaveText(
    "100%",
  );
});

test("monster results and details follow the chosen tier and restore focus", async ({
  page,
}) => {
  await page.goto("/mobs");
  const main = page.getByRole("main");
  await expect(main.locator("h3").first()).toBeInViewport();
  const search = main.getByLabel("몬스터 검색");
  await search.fill("없는몬스터");
  await main.getByRole("button", { name: "필터 초기화" }).click();
  await expect(search).toHaveValue("");
  await main.getByLabel("티어 필터").selectOption("7");
  const card = main.getByRole("button", { name: /T7 체력/ }).first();
  const fame = await card.getByText(/기본 .* 명성/).innerText();
  await card.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "T7" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    dialog.getByText(fame.replace(" 명성", ""), { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeFocused();
});

test("Avalon previews and enlarged maps retain the source link and load local images", async ({
  page,
}) => {
  await page.goto("/avalon");
  await page.getByPlaceholder(/구역명 부분 검색/).fill("Qiient Et Qinsum");
  const map = page.getByAltText("Qiient - Et - Qinsum 아발론 지형 지도");
  await map.first().scrollIntoViewIfNeeded();
  await expect(map.first()).toHaveAttribute(
    "src",
    /^\/game-assets\/avalon\/maps\/\d+\.webp$/,
  );
  await map.first().click();
  await expect(map).toHaveCount(2);
  await expect
    .poll(() =>
      map.evaluateAll((imgs) =>
        imgs.every((el) => (el as HTMLImageElement).naturalWidth > 0),
      ),
    )
    .toBe(true);
  await expect(
    page.getByRole("link", { name: /Avalon Travelers/ }),
  ).toHaveCount(2);
});

test("directory opens the portal workspace on demand and returns to the list", async ({
  page,
}) => {
  await page.goto("/avalon");
  await page.getByRole("button", { name: /실시간 포탈 맵/ }).click();
  await expect(
    page.getByRole("button", { name: /길드 공유 맵 생성/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /아발론 구역 도감/ }).click();
  await expect(page.getByPlaceholder(/구역명 부분 검색/)).toBeVisible();
});

test("Outlands terrain and game markers work in the continent and world views", async ({ page }) => {
  await page.goto("/world");
  const map = page.locator("#world-map");
  await map.getByRole("button", { name: "아웃랜드", exact: true }).click();
  const svg = map.locator('svg[aria-label="월드맵"]');
  await expect(svg.locator('image[href*="outlands/"]')).toHaveCount(30);
  await expect(svg.locator("title")).toHaveCount(284);
  await map.getByRole("button", { name: "성", exact: true }).click();
  await expect(map.getByText("23개 구역", { exact: true })).toBeVisible();
  await map.getByRole("button", { name: "전체", exact: true }).click();
  await expect(svg.locator("title")).toHaveCount(418);
  await expect(svg.locator('image[href*="outlands/"]')).toHaveCount(30);
});

test("wheel zoom anchors the map and dragging a zone pans without selecting it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/world", { waitUntil: "networkidle" });
  const map = page.locator("#world-map");
  const svg = map.locator('svg[aria-label="월드맵"]');
  const reset = map.getByRole("button", { name: "배율 초기화" });
  await svg.scrollIntoViewIfNeeded();
  const before = (await svg.boundingBox())!;
  const x = before.x + before.width * 0.35;
  const y = before.y + before.height * 0.43;
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -100);
  await expect(reset).not.toHaveText("100%", { timeout: 2500 });
  const after = (await svg.boundingBox())!;
  expect(Math.abs(after.x + after.width * 0.35 - x)).toBeLessThan(2);
  expect(Math.abs(after.y + after.height * 0.43 - y)).toBeLessThan(2);

  const city = svg.locator("g.cursor-pointer").filter({ hasText: /^Martlock ·/ }).first();
  const box = (await city.locator("image").first().boundingBox())!;
  const selected = map.locator("h2");
  const initial = await selected.allTextContents();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 30, box.y + box.height / 2 - 25, { steps: 5 });
  await page.mouse.up();
  const moved = (await svg.boundingBox())!;
  expect(moved.x - after.x).toBeCloseTo(-30, 0);
  expect(moved.y - after.y).toBeCloseTo(-25, 0);
  expect(await selected.allTextContents()).toEqual(initial);
  await city.locator("image").first().click();
  await expect(selected).toHaveText("Martlock");
  await page.mouse.wheel(0, 100);
  await expect(reset).toHaveText("100%");
});
