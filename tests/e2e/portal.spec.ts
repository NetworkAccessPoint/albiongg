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
await page.reload();
await expect(page.getByText('최근 검색',{exact:true})).toBeVisible();
await page.getByRole("button",{name:"검색 기록 삭제"}).click();
await expect(page.getByText('최근 검색',{exact:true})).toHaveCount(0);
});
