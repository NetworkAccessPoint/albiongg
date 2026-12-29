import { test, expect } from "@playwright/test";

test("mobile guild log includes non-killers and links to the profile analysis", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/characters/asia/KaelenVane");
  const fight = page.locator("details").filter({ hasText: "Red Meridian" });
  await fight.locator("summary").click();
  await expect(fight).toContainText("원거리 2");
  await expect(fight).toContainText("Nox");
  await expect(fight.locator("summary")).toContainText("3데스");
  await page.getByRole("button", { name: "KaelenVane" }).click();
  await expect(fight.locator("summary")).toContainText("1데스");
  await fight.getByRole("link", { name: "캐릭터 성향 분석" }).click();
  await expect(page).toHaveURL(/#analysis$/);
});
