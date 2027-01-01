import { test, expect } from "@playwright/test";

test("reading in a visible tab counts once after 15 uninterrupted seconds", async ({page,baseURL}) => {
  test.skip(!baseURL?.startsWith("http://127.0.0.1:"));
  await page.clock.install();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
  });
  let visits = 0;
  await page.route("**/api/visitors", route => {
    if (route.request().method() === "POST") visits++;
    return route.fulfill({json:{ok:true,data:{today:1,online:0}}});
  });
  await page.goto("/mobs", { waitUntil:"domcontentloaded" });
  await expect(page.locator("footer")).toContainText("실시간");
  await page.clock.fastForward(9000);
  expect(visits).toBe(0);
  const visibility = (value: string) => page.evaluate(v => {
    Object.defineProperty(document,"visibilityState",{configurable:true,value:v});
    document.dispatchEvent(new Event("visibilitychange"));
  },value);
  await visibility("hidden");
  await page.clock.fastForward(20000);
  await visibility("visible");
  await page.clock.fastForward(14000);
  expect(visits).toBe(0);
  await page.clock.fastForward(1100);
  await expect.poll(() => visits).toBe(1);
  await page.clock.fastForward(90000);
  await visibility("hidden");
  await visibility("visible");
  await page.clock.fastForward(20000);
  expect(visits).toBe(1);
});
