import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { BattleAnalyticsBoard } from "@/components/battle-analytics-board";
import { buildBattleAnalytics } from "@/lib/albion/battle-analytics";

const kill = (EventId: number, sec: string) => ({
  EventId, TimeStamp: `2026-03-01T10:30:${sec}Z`,
  Killer: { Id: "a", Name: "Ann", GuildName: "Alpha" },
  Victim: { Id: "b", Name: "Bob", GuildName: "Beta" },
});
const draw = (count: number, single: { battleId: number; totalKills: number } | null) =>
  renderToStaticMarkup(createElement(BattleAnalyticsBoard, {
    region: "asia", single,
    analytics: buildBattleAnalytics([kill(1, "00"), kill(2, "30")].slice(0, count)),
  }));

it("replaces the chart with a paused replay for a single battle", () => {
  const html = draw(2, { battleId: 9, totalKills: 2 });
  expect(html).toContain("전투 리플레이");
  expect(html).toContain("0:00 / 0:31");
  expect(html).toContain("추정");
  expect(html).toContain("장비 미확인");
  expect(html).not.toContain("시간대별 교전 흐름");
  expect(html).not.toContain("일부 처치 누락");
});
it("says how many kills are missing", () =>
  expect(draw(2, { battleId: 9, totalKills: 5 })).toContain("5킬 중 2킬 기록 · 일부 처치 누락"));
it("keeps the existing chart for merged battles", () => {
  expect(draw(2, null)).toContain("시간대별 교전 흐름");
  expect(draw(2, null)).not.toContain("전투 리플레이");
});
it("hides the replay when there are fewer than two kills", () =>
  expect(draw(1, { battleId: 9, totalKills: 1 })).not.toContain("전투 리플레이"));

it("puts the controls before the player cells so phones show them under the score", () => {
  const html = draw(2, { battleId: 9, totalKills: 2 });
  expect(html.indexOf("최대 격전")).toBeGreaterThan(html.indexOf("0:00 / 0:31"));
  expect(html.indexOf("최대 격전")).toBeLessThan(html.indexOf("data-player"));
});
