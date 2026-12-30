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

test("official link collection exposes only canonical site and forum links",async({page})=>{
  test.skip(!process.env.TEST_NEWS,"Requires imported references");
  await page.goto("/updates");
  await page.getByRole("link",{name:"공식 링크",exact:true}).click();
  const panel=page.getByRole("region",{name:"공식 홈페이지와 포럼"});
  await expect(panel.getByRole("link").first()).toBeVisible();
  const hrefs=await panel.locator("article a").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")!));
  expect(hrefs.some(s=>s.startsWith("https://forum.albiononline.com/index.php/Thread/"))).toBe(true);
  expect(hrefs.some(s=>s.startsWith("https://albiononline.com/news/"))).toBe(true);
  expect(new Set(hrefs).size).toBe(hrefs.length);
  expect(hrefs.every(s=>!s.includes("utm_"))).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
