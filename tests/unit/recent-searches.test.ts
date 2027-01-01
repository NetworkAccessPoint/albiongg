import { expect, it } from "vitest";
import { recentSearches, searchHref } from "@/lib/albion/recent-searches";

it("keeps legacy character history and separates names by server and type", () => {
  const old = { name: "Red Watch", server: "asia" };
  const guild = { ...old, kind: "guild" };
  const items = recentSearches([null, guild, old, { ...old, server: "europe" }, { ...old, name: "RED WATCH" }, { ...old, server: "bad" }]);
  expect(items.map(searchHref)).toEqual([
    "/battles?region=asia&guild=Red+Watch", "/live?region=asia&q=Red+Watch", "/live?region=europe&q=Red+Watch",
  ]);
});

it("bounds history, rejects malformed entries and preserves encoded names", () => {
  expect(recentSearches({})).toEqual([]);
  expect(recentSearches([{name:"  ", server:"asia"}, {name:"A",kind:"guild",server:"all"}])).toEqual([]);
  const items = recentSearches(Array.from({ length: 20 }, (_, i) => ({ name: "A&B" + i, server: "all" })));
  expect(items).toHaveLength(6);
  expect(searchHref(items[0])).toBe("/live?region=all&q=A%26B0");
});
