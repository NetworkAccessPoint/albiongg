import { expect, it } from "vitest";
import { parseBonuses } from "@/lib/albion/bonuses";
const start = Date.parse("2026-12-28T23:00:00Z");
const html = `<time dateTime="2026-12-28T23:00:00.000Z" data-local="clock"></time>
<a data-key="s-uncle-frost-returns-to-albion" data-family="fixed" data-noun="Uncle Frost" data-on="now"></a>
<div class="kb-bns-day kb-bns-day--today" data-day="2026-12-29">
<a data-bns-pick="p-bag"><b><span>+20%</span> Bag</b></a>
<a data-bns-pick="g-gathering-bonus-stone"><b>Gathering Bonus: Stone</b></a>
<div data-day="2026-12-28"><a data-bns-pick="p-sword"><b>+10% Sword</b></a>`;
it("checks reset and returns only the current server day", () => {
  expect(parseBonuses(html.replace(/<a data-bns-pick="p-bag".*?<\/a>/, "$&$&"), "asia", start)).toMatchObject({
    production: ["가방 +20%"],
    events: ["석재 채집", "엉클 프로스트의 귀환"],
  });
  expect(parseBonuses(html, "asia", start + 86400000)).toBeNull();
  expect(parseBonuses(html, "europe", start)).toBeNull();
  expect(parseBonuses("", "asia", start)).toBeNull();
});
it("does not reuse yesterday's bonus when production is unread", () => {
  expect(
    parseBonuses(html.replace("p-bag", "unknown"), "asia", start)?.production,
  ).toEqual([]);
});
