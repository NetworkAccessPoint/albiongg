import {test,expect} from "@playwright/test";
test.use({viewport:{width:375,height:812}});
test('portal 17',async({page})=>{
await page.goto('/?region=europe');
await expect(page.getByText('유럽 서버 실시간 메타 TOP 3')).toBeVisible();
await page.goto('/battles?region=europe&guild=Bonjour');
await page.getByRole('button',{name:'길드 저장',exact:true}).click();
await page.goto('/');
await expect(page.getByRole('link',{name:/유럽.*Bonjour/}).first()).toBeVisible();
await page.getByLabel('정확한 캐릭터 이름').fill('KaelenVane');
await page.getByRole('button',{name:'캐릭터 검색',exact:true}).click();
await expect(page.getByTestId('character-result-KaelenVane')).toBeVisible();
await page.reload();
await expect(page.getByText('최근 검색',{exact:true})).toBeVisible();
await page.getByRole("button",{name:"검색 기록 삭제"}).click();
await expect(page.getByText('최근 검색',{exact:true})).toHaveCount(0);
});
test('portal 18',async({page})=>{
await page.goto('/');
const input=page.getByLabel("정확한 캐릭터 이름");
await input.fill("카빙");
await expect(page.getByRole("link",{name:/아이템.*조각용 소드/}).first()).toBeVisible();
await expect(page.getByRole("link",{name:/길드.*카빙/})).toHaveAttribute("href",/guild=/);
await input.fill("Direwolf");
await page.getByRole("link",{name:/몬스터.*Direwolf/}).first().click();
await expect(page.getByLabel("게임 몬스터 검색")).not.toHaveValue("");
await page.goto("/");
await page.getByLabel("정확한 캐릭터 이름").fill("Adrens");
await page.getByRole("link",{name:/지역.*Adrens Hill/}).click();
await expect(page.getByText("Adrens Hill",{exact:true}).first()).toBeVisible();
});
test('portal 19',async({page})=>{
await page.goto("/items?id=T4_MAIN_SWORD");
await expect(page.getByText("기본 IP 700",{exact:false})).toBeVisible();
await expect(page.getByText(/× 16.*× 8/).first()).toBeVisible();
await expect(page.getByText("선택 가능 스킬")).toBeVisible();
await page.getByRole("link",{name:"T6",exact:true}).click();
await expect(page.getByText(/기본 IP 900/)).toBeVisible();
await expect(page.getByRole('heading',{name:/도시별 시세/})).toBeVisible();
await expect(page.getByRole("link",{name:"빌더에서 장착"})).toHaveAttribute("href",/w=T6_MAIN_SWORD/);
});
test('portal 20',async({page})=>{
await page.route("**/api/market/set?*",r=>r.fulfill({json:{prices:{T4_MAIN_SWORD:1000}}}));
await page.goto("/builder?w=T4_MAIN_SWORD&o=&h=&s=&a=&c=&p=&f=");
await expect(page.getByText(/예상 IP 700/)).toBeVisible();
await page.getByRole("button",{name:"세트 시세 조회"}).click();
await page.getByLabel("재구매 세트 수").selectOption("5");
await expect(page.getByText(/5세트 · 5,000/)).toBeVisible();
await page.getByRole("button",{name:"비교 기준 저장"}).click();
await expect(page.getByText(/IP 차이 0/)).toBeVisible();
await page.getByLabel("구매 도시").selectOption("Martlock");
await expect(page.getByText(/5세트 · 5,000/)).toHaveCount(0);
});
test('portal 21',async({page})=>{
await page.goto('/events?region=asia');
await page.getByLabel('주간 계획 추가').fill('길드 원정');
await page.getByLabel('주간 계획 추가').press('Enter');
await page.getByRole('checkbox',{name:'길드 원정'}).check();
await page.reload();
await expect(page.getByRole('checkbox',{name:'길드 원정'})).toBeChecked();
await page.getByRole('button',{name:'유럽',exact:true}).click();
await expect(page.getByRole('checkbox',{name:'길드 원정'})).toHaveCount(0);
await page.getByRole('button',{name:'아시아',exact:true}).click();
await page.getByRole('button',{name:'길드 원정 삭제'}).click();
await expect(page.getByRole('checkbox',{name:'길드 원정'})).toHaveCount(0);
});
test('portal 22',async({page})=>{
await page.route("**/api/market/trade?*",r=>r.fulfill({json:{cities:[{city:"Bridgewatch",sellPriceMin:1000,sellStale:false},{city:"Martlock",buyPriceMax:2000,buyStale:false}],history:[{date:"2026-12-29",price:1800}]}}));
await page.goto("/market");
await expect(page.getByText(/손익분기 판매가/).first()).toBeVisible();
await page.getByRole("button",{name:"도시 간 무역"}).click();
await page.getByRole("button",{name:"무역 시세 조회"}).click();
await expect(page.getByText(/1,800/)).toBeVisible();
await page.getByLabel("무역 수량").fill("10");
await page.getByLabel("판매 세율").fill("4");
await page.getByLabel("총 운송비").fill("200");
await expect(page.getByText(/예상 순이익 9,000/)).toBeVisible();
await page.getByLabel("도착 도시").selectOption("Bridgewatch");
await expect(page.getByText(/예상 순이익/)).toHaveCount(0);
});
test('portal 23',async({page})=>{
await page.goto('/rankings?region=asia&kind=guild');
await expect(page.getByRole('heading',{name:'공개 전적 랭킹'})).toBeVisible();
if(process.env.TEST_RANKING_FIXTURE==='1' && page.url().includes('127.0.0.1')){
  const row=page.getByRole('row').filter({hasText:"SampleGuild"});
  await expect(row).toContainText("↑1");
}
await page.getByRole('link',{name:'무기',exact:true}).click();
await expect(page).toHaveURL(/kind=weapon/);
await page.getByRole('link',{name:'3일',exact:true}).click();
await expect(page.getByRole('link',{name:'3일',exact:true})).toHaveAttribute('aria-current','page');
await page.getByRole('link',{name:'유럽',exact:true}).click();
await expect(page).toHaveURL(/region=europe.*days=3/);
await page.getByRole('link',{name:'플레이어',exact:true}).click();
await expect(page.getByText(/플레이어 이름/)).toBeVisible();
});
test('portal 24',async({page})=>{
await page.goto("/updates");
await expect(page.getByRole("heading",{name:"패치·공략 센터"})).toBeVisible();
await page.getByRole("link",{name:"밸런스",exact:true}).click();
await page.getByLabel("변경 이력 검색").fill("활");
await page.getByRole("button",{name:"검색",exact:true}).click();
await expect(page.getByText(/13m → 15m/)).toBeVisible();
await expect(page.getByText(/15초 → 10초/)).toBeVisible();
await expect(page.getByRole("link",{name:"공식 원문"}).first()).toHaveAttribute("href",/^https:\/\/forum\.albiononline\.com/);
await page.getByRole("link",{name:"공략",exact:true}).click();
await expect(page.getByRole("link",{name:"빌더 열기"})).toBeVisible();
});
