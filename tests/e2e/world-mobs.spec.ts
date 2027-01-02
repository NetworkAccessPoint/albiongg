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
  await main.getByRole("button", {name:"구역 즐겨찾기"}).click();
  await main.getByRole("button", {name:"이 경로 저장"}).click();
  await page.reload();
  await main.getByText("저장한 구역·경로 (2)").click();
  await main.getByRole("button", {name:"Caerleon → Martlock", exact:true}).click();
  await expect(main.getByText("최단 이동 경로:", {exact:true})).toBeVisible();
  await main.getByLabel("경로에서 레드존·블랙존 제외").check();
  await expect(main.getByText(/제외하면 갈 수 없습니다/)).toBeVisible();
  await main.getByLabel("경로에서 레드존·블랙존 제외").uncheck();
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
  for (const sort of ["fame", "hp"]) {
    await main.getByLabel("정렬").selectOption(sort);
    const cards = await main.getByRole("button", { name: /T[3-8] 체력/ }).allInnerTexts();
    expect(cards.length).toBeGreaterThan(20);
    const values = cards.map(text => Number(text.replaceAll(",", "").match(
      sort === "hp" ? /체력\s*(\d+)/ : /기본\s*(\d+)/
    )![1]));
    expect(values).toEqual([...values].sort((a, b) => b - a));
  }
  await main.getByLabel("콘텐츠 필터").selectOption("헬게이트");
  await expect(main.locator("h3").first()).toBeVisible();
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

test.describe("mobile world map", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("pinch anchors terrain, hands off to one finger and keeps taps working", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Multi-touch input uses Chrome's touch protocol");
    await page.goto("/world", { waitUntil: "networkidle" });
    const map = page.locator("#world-map");
    const svg = map.locator('svg[aria-label="월드맵"]');
    const reset = map.getByRole("button", { name: "배율 초기화" });
    await svg.scrollIntoViewIfNeeded();
    const box = (await svg.boundingBox())!;
    const x = Math.round(box.x + box.width * 0.42);
    const y = Math.round(box.y + box.height * 0.46);
    const session = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", ...offsets: number[]) =>
      session.send("Input.dispatchTouchEvent", {
        type, touchPoints: offsets.map((dx, id) => ({ x: x + dx, y, id })),
      });
    await touch("touchStart", -35, 35);
    await touch("touchMove", -70, 70);
    // CDP ends the listed contact, leaving finger 0 on the map.
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd", touchPoints: [{ x: x + 70, y, id: 1 }],
    });
    await expect(reset).toHaveText("200%", { timeout: 2500 });
    const enlarged = (await svg.boundingBox())!;
    expect(Math.abs(enlarged.x + 2 * (x - box.x) - x)).toBeLessThan(2);
    expect(Math.abs(enlarged.y + 2 * (y - box.y) - y)).toBeLessThan(2);
    await touch("touchMove", -40);
    await touch("touchEnd");
    await expect.poll(async () => Math.round((await svg.boundingBox())!.x - enlarged.x)).toBe(30);
    const swipeUp = async () => {
      await touch("touchStart", 0);
      for (const dy of [20, 40, 60]) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove", touchPoints: [{ x, y: y - dy, id: 0 }],
        });
      }
      await touch("touchEnd");
    };
    await swipeUp();
    await expect.poll(async () => Math.round(enlarged.y - (await svg.boundingBox())!.y)).toBe(60);
    await expect(map.locator("h2")).toHaveCount(0);
    await touch("touchStart", -80, 80);
    await touch("touchMove", -30, 30);
    await touch("touchEnd");
    await expect(reset).toHaveText("100%");
    await svg.locator("g.cursor-pointer").filter({ hasText: /^Martlock ·/ }).locator("image").first().tap();
    await expect(map.locator("h2")).toHaveText("Martlock");
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
    const scrollY = await page.evaluate(() => window.scrollY);
    await swipeUp();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY);
  });
});

for (const mobile of [false, true]) {
  test.describe(mobile ? "mobile fullscreen fallback" : "desktop fullscreen", () => {
    test.use({ hasTouch: mobile, isMobile: mobile, viewport: mobile
      ? { width: 375, height: 812 } : { width: 1280, height: 900 } });

    test("fullscreen map keeps the view and exits cleanly", async ({ page }) => {
      if (mobile) await page.addInitScript(() => {
        Object.defineProperty(document, "fullscreenEnabled", { value: false });
      });
      await page.goto("/world", { waitUntil: "networkidle" });
      const map = page.locator("#world-map");
      const svg = map.locator('svg[aria-label="월드맵"]');
      const button = (name: string) => map.getByRole("button", { name, exact: true });
      const press = (name: string) => mobile ? button(name).tap() : button(name).click();
      const center = () => svg.evaluate(el => {
        const frame = el.parentElement!;
        return (frame.scrollLeft + frame.clientWidth / 2) / frame.scrollWidth;
      });
      await press("확대");
      await press("확대");
      await press("확대");
      await svg.evaluate(el => el.parentElement!.scrollTo(el.clientWidth * 0.23, 36));
      const initial = await center();
      await press("지도 전체화면");
      await expect(button("전체화면 종료")).toBeVisible({ timeout: 2500 });
      await expect.poll(() => map.evaluate(el => el.clientHeight / window.innerHeight)).toBeGreaterThan(0.98);
      await expect.poll(center).toBeCloseTo(initial, 2);
      await expect(button("배율 초기화")).toHaveText("250%");
      if (!mobile) await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe("world-map");
      await press("확대");
      await expect(button("배율 초기화")).toHaveText("300%");
      await press("아웃랜드");
      await expect(button("배율 초기화")).toHaveText("100%");
      await expect(svg.locator("title")).toHaveCount(284);
      if (mobile) await page.setViewportSize({ width: 812, height: 375 });
      await expect(button("전체화면 종료")).toBeInViewport();
      await expect(svg).toBeInViewport();
      await press("전체화면 종료");
      await expect(button("지도 전체화면")).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
      await expect(button("아웃랜드")).toHaveAttribute("aria-pressed", "true");
    });
  });
}

test("game records show the source tier and stats for Direwolf", async ({ page }) => {
  await page.goto("/mobs");
  await page.getByLabel("몬스터 검색").fill("다이어울프");
  await expect(page.getByRole("button", {name:/다이어울프.*1,180/})).toBeVisible();
  await page.getByRole("button", {name:"게임 데이터"}).click();
  await page.getByLabel("게임 몬스터 검색").fill("MOB_DIREWOLF");
  const row = page.locator("article").filter({hasText:"다이어울프"}).first();
  await expect(row).toContainText("T6");
  await expect(row).toContainText("1,180");
  await expect(row).toContainText("125");
  await expect(page.getByRole("link",{name:"게임 데이터 출처"})).toHaveAttribute("href",/ao-bin-dumps/);
});
