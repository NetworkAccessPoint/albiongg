import {test,expect} from "@playwright/test";
test("published Korean news opens with its summary, full text and official source",async({page,baseURL})=>{
  test.skip(!process.env.TEST_NEWS,"Requires an imported official article");
  await page.goto("/updates?kind=공지");
  await page.getByRole("link",{name:"한국어 번역 전문"}).first().click();
  await expect(page.getByRole("heading",{name:"핵심 요약"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"한국어 번역 전문"})).toBeVisible();
  await expect(page.locator("article h1")).toHaveText(/[가-힣]/);
  await expect(page.getByRole("link",{name:/공식 원문/})).toHaveAttribute("href",/^https:\/\/steamstore-a\.akamaihd\.net\/news\/externalpost\/steam_community_announcements\/\d+$/);
  if(baseURL?.includes("127.0.0.1")){
    await page.goto("/updates?q=전문에서만");
    await expect(page.getByRole("link",{name:"한국어 번역 전문"})).toHaveCount(1);
  }
  await page.goto("/updates?kind=패치");
  await page.getByRole("link",{name:"한국어 번역 전문"}).first().click();
  await expect(page.getByText(/AI가 번역/)).toBeVisible();
});
