import { expect, it } from "vitest";
import {
  battleFeed,
  timeBuckets,
  directKills,
  mostEngaged,
} from "@/lib/albion/comparison";
import { observedTeams } from "@/lib/albion/gameinfo";

it("uses historical guilds, excludes third parties and counts both directions", () => {
  const roster = ["A", "B", "C"].map((id) => ({
    id,
    name: id,
    guildName: id,
    kills: 0,
    deaths: 0,
  }));
  const teams = observedTeams([], roster);
  const events = [
    ["A", "B"],
    ["C", "A"],
    ["A", "C"],
    ["C", "B"],
    ["B", "B"],
  ].map(([a, b], i) => ({
    EventId: i + 1,
    TimeStamp: "2026-12-13T14:32:21Z",
    Killer: { Id: a, Name: a, GuildName: "new" },
    Victim: { Id: b, Name: b },
  }));
  const feed = battleFeed(teams, events);
  expect(mostEngaged(teams, feed, "A")?.key).toBe("C");
  expect(directKills(feed, "C", "A").map((e) => e.id)).toEqual([2, 3]);
});

it("keeps quiet minutes and excludes other guilds from the selected timeline", () => {
  const base = {
    time: "",
    killer: "",
    victim: "",
    from: "A",
    to: "B",
    fame: 0,
  };
  const bins = timeBuckets(
    [
      { ...base, id: 3, timestamp: 120000, from: "B", to: "A" },
      { ...base, id: 2, timestamp: 60000, from: "C" },
      { ...base, id: 1, timestamp: 59999 },
    ],
    "A",
  );
  expect(bins.map((b) => [b.kills, b.deaths])).toEqual([
    [1, 0],
    [0, 0],
    [0, 1],
  ]);
});
