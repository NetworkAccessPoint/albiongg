import { test, expect } from "@playwright/test";

test("mobile guild log includes non-killers and carries both compositions into coaching", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const fight = page.locator("details").filter({ hasText: "Red Meridian" });
  await fight.locator("summary").click();
  await expect(fight).toContainText("원거리 2");
  await expect(fight).toContainText("Nox");
  await expect(fight.locator("summary")).toContainText("3데스");
  await page.getByRole("button", { name: "KaelenVane" }).click();
  await expect(fight.locator("summary")).toContainText("1데스");
  await fight.getByRole("link", { name: "이 전투로 코칭 받기" }).click();
  await expect(page.locator("#coach-goal-input")).toHaveValue(
    /Red Meridian.*곰발바닥.*상대는 원거리 2/,
  );
  await expect(page.locator("#target-content")).toHaveValue(/소규모 로밍/);
  await page.getByTestId("submit-coach-goal").click();
  await expect(page.getByTestId("recommendation-evidence-block")).toBeVisible();
});
