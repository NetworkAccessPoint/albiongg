import { expect, test } from "@playwright/test";
test.use({ viewport: { width: 375, height: 812 } });
test("directory keeps routes and supports keyboard close and filter reset", async ({
  page,
}) => {
  await page.goto("/avalon");
  const q = page.getByLabel("아발론 구역 검색");
  await expect(q).toBeInViewport();
  await q.fill("zzzzzz");
  await page.getByRole("button", { name: "필터 초기화" }).click();
  await expect(q).toHaveValue("");
  const first = page.locator("article").first();
  await first.getByRole("button", { name: "지도 보기" }).click();
  const d = page.getByRole("dialog");
  await d.getByRole("button", { name: "지도 확대" }).click();
  const full = d.getByRole("button", { name: "지도 축소" });
  expect(
    await full.evaluate((el) => el.clientWidth > el.parentElement!.clientWidth),
  ).toBe(true);
  await full.click();
  await d.getByRole("button", { name: /경로에 추가/ }).click();
  await page.keyboard.press("Escape");
  await expect(d).not.toBeVisible();
  await page.reload();
  await page.getByText("내 경로 (1)", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "경로에서 삭제" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page.locator("article").first()).toBeInViewport();
});
test("event archive filters categories independently of the countdown", async ({
  page,
}) => {
  await page.goto("/events");
  await page.getByLabel("타임존 선택").selectOption("Asia/Seoul");
  await expect(page.getByText("08:00", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: /제작·제련/ }).click();
  await page.getByLabel("이벤트 검색").fill("광석");
  await expect(page.getByText("광석 제련", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /채집 이벤트/ }).click();
  await expect(
    page.getByRole("heading", { name: "광석 채집 보너스" }),
  ).toBeVisible();
});
test("home separates server reports from unconfirmed bonuses", async ({
  page,
}) => {
  await page.route("**/api/bonuses?*", (r) =>
    r.fulfill({
      json: {
        production: r.request().url().includes("asia") ? ["가방 +20%"] : [],
        events: ["석재 채집"],
        expires: Date.now() + 600000,
      },
    }),
  );
  await page.goto("/");
  const today = page.getByRole("region", { name: "오늘의 보너스와 이벤트" });
  await expect(today.getByText("가방 +20%")).toBeVisible();
  await today.getByRole("button", { name: "유럽" }).click();
  await expect(today.getByText("집계 대기")).toBeVisible();
  await expect(today.getByText("가방 +20%")).toHaveCount(0);
  await today.getByRole("link", { name: /이벤트 도감/ }).click();
  const schedule = page.getByRole("region", { name: "서버 일정" });
  await expect(schedule.getByRole("button", { name: "유럽" })).toHaveAttribute("aria-pressed", "true");
  await schedule.getByRole("button", { name: "아메리카" }).click();
  await page.getByRole("link", { name: /오늘의 보너스/ }).click();
  await expect(today.getByRole("button", { name: "아메리카" })).toHaveAttribute("aria-pressed", "true");
  await expect(today.getByText("집계 대기")).toBeVisible();
});

test("shared map waits for the server and offers manual copy on denial", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("blocked")) },
    }),
  );
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/avalon-maps/abcd1234", async (r) => {
    await pending;
    await r.fulfill({
      json: {
        ok: true,
        data: {
          name: "테스트 공유 맵",
          nodes: [],
          edges: [],
          trash: [],
          audit: [],
        },
      },
    });
  });
  await page.goto("/avalon?map=abcd1234");
  await expect(page.getByText("공유 지도를 불러오는 중…")).toBeVisible();
  await expect(page.getByLabel("연결할 구역 검색")).toHaveCount(0);
  release();
  await expect(page.getByText("테스트 공유 맵")).toBeVisible();
  await page.getByRole("button", { name: "길드 공유 링크 복사" }).click();
  await expect(page.getByLabel("직접 복사할 내용")).toHaveValue(
    /avalon\?map=abcd1234$/,
  );
});

test("personal portal graph adds a connection and supports zoom reset", async ({
  page,
}) => {
  await page.goto("/avalon");
  await page.getByRole("button", { name: "실시간 포탈 맵" }).click();
  const q = page.getByLabel("연결할 구역 검색");
  for (const name of ["Cieitos", "Cilos"]) {
    await q.fill(name + " Otatrom");
    await page
      .getByRole("button", { name: new RegExp(name + ".*Otatrom") })
      .first()
      .click();
  }
  await page.getByRole("button", { name: "확대", exact: true }).click();
  const reset = page.getByRole("button", { name: "배율 초기화" });
  await expect(reset).toHaveText("115%");
  await reset.click();
  await expect(reset).toHaveText("100%");
  await page.getByRole("button", { name: "포탈 목록 (1)" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  expect(
    await page
      .locator("table")
      .evaluate((t) => t.getBoundingClientRect().right <= innerWidth),
  ).toBe(true);
});

test("shared map rejects simultaneous stale writes", async ({ request, baseURL }) => {
  test.skip(!baseURL?.startsWith("http://127.0.0.1:"), "격리 서버 전용");
  const created = await request.post("/api/avalon-maps", { data: {} });
  const { data } = await created.json();
  const path = "/api/avalon-maps/" + data.id;
  const writes = await Promise.all(["first", "second"].map(name =>
    request.put(path, { data: { ...data, name } })
  ));
  expect(writes.map(r => r.status()).sort()).toEqual([200, 409]);
  const winner = await writes.find(r => r.ok())!.json();
  expect((await (await request.get(path)).json()).data).toEqual(winner.data);
  expect(winner.data.updatedAt).not.toEqual(data.updatedAt);
});

test("unsaved shared map edits survive directory navigation", async ({ page }) => {
  let writes = 0;
  page.on("request", req => { if (req.method() === "PUT") writes++; });
  await page.route("**/api/avalon-maps/abcd1234", route => route.request().method() === "PUT"
    ? route.fulfill({ status: 409, json: { ok: false } })
    : route.fulfill({ json: { ok: true, data: { name: "원본", updatedAt: new Date().toISOString(),
        nodes: [], edges: [], audit: [], trash: [] } } }));
  await page.goto("/avalon?map=abcd1234");
  await page.getByRole("button", { name: /설정 · 활동 기록/ }).click();
  await page.getByLabel("맵 이름").fill("보관할 내용");
  await expect(page.getByText(/먼저 수정/)).toBeVisible();
  await page.getByRole("button", { name: "아발론 구역 도감" }).click();
  await page.getByRole("button", { name: "실시간 포탈 맵" }).click();
  await expect(page.getByText(/임시 저장된 수정본/)).toBeVisible();
  await expect(page.getByText("보관할 내용", { exact: true })).toBeVisible();
  expect(writes).toBe(1);
  await expect(page.getByRole("button", {name:"새 공유 지도로 저장"})).toBeVisible();
});
