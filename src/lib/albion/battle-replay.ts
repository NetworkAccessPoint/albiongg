// Type-only import: this module runs in the browser and must not pull in zod.
import type { KillEvent } from "./gameinfo";

export type ReplaySide = "A" | "B" | "C";

/** One kill. `k`, `v` and `assists` are indexes into `analytics.players`. */
export interface ReplayEvent {
  t: number;
  k: number;
  v: number;
  fame: number;
  assists: number[];
}

export interface ReplayState {
  applied: number;
  kills: Record<ReplaySide, number>;
  deaths: Record<ReplaySide, number>;
  down: Set<number>;
}

/**
 * Respawns are not recorded. Credit shortly after a death may be damage dealt
 * before it, so only later activity counts as being back in the fight.
 */
const RELIGHT_MS = 30_000;
const BUSY_WINDOW_MS = 20_000;
const BUCKETS = 100;
/** Longest real time one tick may cover, so a hidden tab does not skip ahead. */
const MAX_TICK_MS = 250;

export function buildReplayEvents(
  events: KillEvent[],
  players: { id: string }[],
): ReplayEvent[] {
  const indexOf = new Map(players.map((p, i) => [p.id, i]));
  const sorted = events
    .map((e) => ({ e, at: Date.parse(e.TimeStamp) }))
    .sort((a, b) => a.at - b.at || a.e.EventId - b.e.EventId);

  return sorted.flatMap(({ e, at }) => {
    const k = indexOf.get(e.Killer.Id);
    const v = indexOf.get(e.Victim.Id);
    if (k === undefined || v === undefined) return [];
    const assists = new Set<number>();
    for (const p of e.Participants ?? []) {
      const i = indexOf.get(p.Id);
      if (i !== undefined && i !== k) assists.add(i);
    }
    return [
      {
        t: at - sorted[0].at,
        k,
        v,
        fame: Math.round(e.TotalVictimKillFame ?? 0),
        assists: [...assists],
      },
    ];
  });
}

/** Ends a second after the last kill, on a 100ms step the seek slider can reach. */
export function replayDuration(events: ReplayEvent[]): number {
  if (!events.length) return 0;
  return Math.ceil((events[events.length - 1].t + 1000) / 100) * 100;
}

/** Rebuilds the moment `t` from the start, so seeking and playing always agree. */
export function replayStateAt(
  events: ReplayEvent[],
  sides: ReplaySide[],
  t: number,
): ReplayState {
  const kills = { A: 0, B: 0, C: 0 };
  const deaths = { A: 0, B: 0, C: 0 };
  const diedAt = new Map<number, number>();
  let applied = 0;
  for (const e of events) {
    if (e.t > t) break;
    for (const p of [e.k, ...e.assists]) {
      const died = diedAt.get(p);
      if (died !== undefined && e.t - died >= RELIGHT_MS) diedAt.delete(p);
    }
    diedAt.set(e.v, e.t);
    kills[sides[e.k]]++;
    deaths[sides[e.v]]++;
    applied++;
  }
  return { applied, kills, deaths, down: new Set(diedAt.keys()) };
}

export function nextKillTime(events: ReplayEvent[], t: number): number | null {
  return events.find((e) => e.t > t)?.t ?? null;
}

export function prevKillTime(events: ReplayEvent[], t: number): number | null {
  return events.filter((e) => e.t < t).at(-1)?.t ?? null;
}

/** Start of the 20-second window with the most kills; the earliest wins a tie. */
export function busiestStart(events: ReplayEvent[]): number {
  let best = 0;
  let most = 0;
  let end = 0;
  events.forEach((e, start) => {
    while (end < events.length && events[end].t < e.t + BUSY_WINDOW_MS) end++;
    if (end - start > most) {
      most = end - start;
      best = e.t;
    }
  });
  return best;
}

export function killBuckets(
  events: ReplayEvent[],
  sides: ReplaySide[],
): Record<ReplaySide, number>[] {
  const duration = replayDuration(events);
  const buckets = Array.from({ length: BUCKETS }, () => ({ A: 0, B: 0, C: 0 }));
  for (const e of events) {
    buckets[Math.floor((e.t / duration) * BUCKETS)][sides[e.k]]++;
  }
  return buckets;
}

export function advance(
  t: number,
  elapsedMs: number,
  speed: number,
  duration: number,
): number {
  return Math.min(duration, t + Math.min(elapsedMs, MAX_TICK_MS) * speed);
}

export function highlightMs(speed: number): number {
  return Math.max(2500, speed * 600);
}

export type ReplayMark = "assist" | "killer" | "victim";
const MARK_RANK: Record<ReplayMark, number> = { assist: 0, killer: 1, victim: 2 };

/** Who to outline at `t`: everyone in a kill no older than `windowMs`. */
export function replayMarks(
  events: ReplayEvent[],
  t: number,
  windowMs: number,
): Map<number, ReplayMark> {
  const marks = new Map<number, ReplayMark>();
  const mark = (player: number, as: ReplayMark) => {
    const current = marks.get(player);
    if (!current || MARK_RANK[as] > MARK_RANK[current]) marks.set(player, as);
  };
  for (const e of events) {
    if (e.t > t) break;
    if (t - e.t > windowMs) continue;
    for (const p of e.assists) mark(p, "assist");
    mark(e.k, "killer");
    mark(e.v, "victim");
  }
  return marks;
}

/** Index of the nearest cell one row up (-1) or down (1), or `at` at the edge. */
export function rowNeighbour(
  cells: { x: number; y: number }[],
  at: number,
  dir: 1 | -1,
): number {
  const from = cells[at];
  let best = at;
  let bestDy = Infinity;
  let bestDx = Infinity;
  cells.forEach((c, i) => {
    const dy = (c.y - from.y) * dir;
    const dx = Math.abs(c.x - from.x);
    if (dy > 0 && (dy < bestDy || (dy === bestDy && dx < bestDx))) {
      best = i;
      bestDy = dy;
      bestDx = dx;
    }
  });
  return best;
}

export function coverageText(received: number, total: number): string | null {
  if (received >= total) return null;
  const n = (value: number) => value.toLocaleString("ko-KR");
  return `${n(total)}킬 중 ${n(received)}킬 기록 · 일부 처치 누락`;
}
