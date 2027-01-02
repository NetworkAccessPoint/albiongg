import { expect, it } from "vitest";
import { buildBattleAnalytics } from "@/lib/albion/battle-analytics";
import {
  advance, buildReplayEvents, busiestStart, coverageText, highlightMs, killBuckets,
  nextKillTime, prevKillTime, replayDuration, replayMarks, replayStateAt, rowNeighbour,
  type ReplayEvent, type ReplaySide,
} from "@/lib/albion/battle-replay";

const sides: ReplaySide[] = ["A", "B", "C"];
const ev = (t: number, k: number, v: number, assists: number[] = []): ReplayEvent =>
  ({ t, k, v, fame: 0, assists });
const raw = (EventId: number, sec: string, k: string, v: string, parts: string[] = []) => ({
  EventId, TimeStamp: `2026-03-01T10:30:${sec}Z`, TotalVictimKillFame: 10.6,
  Killer: { Id: k, Name: k }, Victim: { Id: v, Name: v },
  Participants: parts.map((Id) => ({ Id, Name: Id })),
});

it("orders by time then EventId and maps people to player indexes", () => {
  const players = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const events = [raw(9, "05", "b", "a"), raw(8, "05", "a", "b"), raw(10, "00", "a", "c", ["a", "b", "b"])];
  expect(buildReplayEvents(events, players)).toEqual([
    { t: 0, k: 0, v: 2, fame: 11, assists: [1] },
    { t: 5000, k: 0, v: 1, fame: 11, assists: [] },
    { t: 5000, k: 1, v: 0, fame: 11, assists: [] },
  ]);
});

it("keeps every kill in analytics, beyond the 120-item feed", () => {
  const a = buildBattleAnalytics(Array.from({ length: 130 }, (_, i) => raw(i + 1, "00", "a", "b")));
  expect(a.killFeed).toHaveLength(120);
  expect(a.replay).toHaveLength(130);
  expect([a.players[a.replay[0].k].id, a.players[a.replay[0].v].id]).toEqual(["a", "b"]);
});

it("counts kills and deaths by side, including repeat deaths and same-side kills", () => {
  expect(replayStateAt([ev(0, 0, 1), ev(40000, 0, 1), ev(50000, 1, 1)], sides, 50000)).toEqual({
    applied: 3, kills: { A: 2, B: 1, C: 0 }, deaths: { A: 0, B: 3, C: 0 }, down: new Set([1]),
  });
});

it("relights a fallen player at 30s but not at 29.999s, as killer or assist", () => {
  expect(replayStateAt([ev(0, 0, 1), ev(29999, 1, 2)], sides, 29999).down.has(1)).toBe(true);
  expect(replayStateAt([ev(0, 0, 1), ev(30000, 1, 2)], sides, 30000).down.has(1)).toBe(false);
  expect(replayStateAt([ev(0, 0, 1), ev(30000, 0, 2, [1])], sides, 30000).down.has(1)).toBe(false);
});

it("steps over kills that share a timestamp as one moment", () => {
  const e = [ev(0, 0, 1), ev(5000, 0, 1), ev(5000, 1, 0), ev(9000, 0, 2)];
  expect([nextKillTime(e, 0), nextKillTime(e, 5000), nextKillTime(e, 9000)]).toEqual([5000, 9000, null]);
  expect([prevKillTime(e, 9000), prevKillTime(e, 5000), prevKillTime(e, 0)]).toEqual([5000, 0, null]);
  expect(replayStateAt(e, sides, 5000).applied).toBe(3);
});

it("picks the earliest busiest 20s window and excludes its end", () => {
  expect(busiestStart([ev(0, 0, 1), ev(20000, 0, 1), ev(39999, 0, 1), ev(80000, 0, 1), ev(81000, 0, 1)])).toBe(20000);
  expect(busiestStart([])).toBe(0);
});

it("spreads every kill over 100 buckets", () => {
  const e = [ev(0, 0, 1), ev(99000, 1, 0)];
  const b = killBuckets(e, sides);
  expect(replayDuration(e)).toBe(100000);
  expect([b.length, b[0].A, b[99].B]).toEqual([100, 1, 1]);
});

it("does not jump after a hidden tab and stops at the end", () => {
  expect(advance(1000, 100, 4, 60000)).toBe(1400);
  expect(advance(1000, 60000, 4, 60000)).toBe(2000); // 한 번에 최대 250ms만 인정
  expect(advance(59900, 100, 10, 60000)).toBe(60000);
});

it("keeps highlights readable at high speed and states missing records", () => {
  expect([highlightMs(1), highlightMs(4), highlightMs(10)]).toEqual([2500, 2500, 6000]);
  expect(coverageText(350, 497)).toBe("497킬 중 350킬 기록 · 일부 처치 누락");
  expect(coverageText(497, 497)).toBeNull();
});

it("ends on a 100ms step so the slider can reach the end and replay restarts", () => {
  expect(replayDuration([ev(0, 0, 1), ev(567042, 0, 1)])).toBe(568100);
  expect(replayDuration([])).toBe(0);
});

it("keeps marking a kill for its full time when others follow or tie", () => {
  const e = [ev(0, 0, 1, [2]), ev(1000, 3, 4), ev(1000, 5, 6)];
  const all = { 0: "killer", 1: "victim", 2: "assist", 3: "killer", 4: "victim", 5: "killer", 6: "victim" };
  expect(Object.fromEntries(replayMarks(e, 1000, 2500))).toEqual(all);
  expect(Object.fromEntries(replayMarks(e, 2500, 2500))).toEqual(all);
  expect([...replayMarks(e, 2501, 2500).keys()].sort()).toEqual([3, 4, 5, 6]);
});

it("does not let a later kill or assist hide a death", () => {
  const e = [ev(0, 0, 1), ev(500, 1, 2, [0]), ev(600, 3, 0)];
  expect(Object.fromEntries(replayMarks(e, 600, 2500))).toEqual({ 0: "victim", 1: "victim", 2: "victim", 3: "killer" });
  expect(replayMarks(e, 500, 2500).get(0)).toBe("killer");
});

it("moves up and down to the nearest cell of the next row", () => {
  // Rows of 3, 3 and 1, then another role group whose cells are right-aligned.
  const cells = [[0, 0], [20, 0], [40, 0], [0, 20], [20, 20], [40, 20], [0, 40], [40, 70]].map(([x, y]) => ({ x, y }));
  expect(rowNeighbour(cells, 1, 1)).toBe(4);
  expect(rowNeighbour(cells, 4, -1)).toBe(1);
  expect(rowNeighbour(cells, 5, 1)).toBe(6);
  expect(rowNeighbour(cells, 6, 1)).toBe(7);
  expect(rowNeighbour(cells, 7, -1)).toBe(6);
  expect(rowNeighbour(cells, 2, -1)).toBe(2);
  expect(rowNeighbour(cells, 7, 1)).toBe(7);
});
