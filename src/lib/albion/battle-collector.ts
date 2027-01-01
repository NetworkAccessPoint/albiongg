import { setTimeout as wait } from "node:timers/promises";
import { prisma } from "@/lib/db";
import { HOSTS, normalizeBattles } from "./live-battles";
import type { AlbionRegion } from "./types";

const week = 7 * 86400000;
const pageSize = 50;
// The killboard rejects offsets >= 10,000.
const maxOffset = 10000;

export async function pruneBattles(region: AlbionRegion) {
  const result = await prisma.battleSummary.deleteMany({
    where: { region, startTime: { lt: new Date(Date.now() - week) } },
  });
  return result.count;
}

export function cooldown(value: string | null, failures = 0, now = Date.now()) {
  const requested = !value ? 0 : /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return Math.max(Math.min(300000, 60000 * 2 ** failures), Number.isFinite(requested) ? requested : 0);
}

export class Throttled extends Error {
  constructor(readonly retryMs: number, offset: number) {
    super("Killboard HTTP 429 at offset " + offset);
  }
}

async function readPage(region: AlbionRegion, offset: number) {
  const url = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/battles?sort=recent&limit=${pageSize}&offset=${offset}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: "error" });
  if (res.status === 429) throw new Throttled(cooldown(res.headers.get("retry-after")), offset);
  if (!res.ok) throw new Error(`Killboard HTTP ${res.status} at offset ${offset}`);
  const raw: unknown = await res.json();
  if (!Array.isArray(raw)) throw new Error("Invalid battle list");
  const items = normalizeBattles(region, raw);
  if (raw.length && !items.length) throw new Error("Invalid battle records");
  const now = Date.now();
  const rows = items.flatMap(({ id, startTime, ...summary }) => {
    const time = Date.parse(startTime);
    if (!(time >= now - week && time <= now)) return [];
    return [{ ...summary, battleId: BigInt(id), startTime: new Date(time) }];
  });
  return { rows, last: raw.length < pageSize || items.every(b => Date.parse(b.startTime) < now - week) };
}

type Cursor = { head: number[]; target: number[]; next: number; edge: number[] };

// Keep the old overlap target until the entire interrupted range has been traversed.
// Five overlapping records tolerate feed movement between consecutive requests.
export async function refreshPage(region: AlbionRegion, resume = false) {
  const key = "battle-recovery:" + region;
  const saved = await prisma.apiCache.findUnique({where:{key}});
  const cursor = saved && +saved.expiresAt > Date.now() ? saved.payload as unknown as Cursor : null;
  if (resume && !cursor?.next) return { inserted: 0, pending: false };
  const offset = resume && cursor ? cursor.next : 0;
  const { rows, last } = await readPage(region, offset);
  const ids = rows.map(r => Number(r.battleId));
  const target = cursor ? (cursor.next ? cursor.target : cursor.head) :
    (await prisma.battleSummary.findMany({where:{region}, orderBy:{startTime:"desc"},take:50,
      select:{battleId:true}})).map(r=>Number(r.battleId));
  const head = offset && cursor ? cursor.head : ids;
  let next = offset + pageSize - 5;
  let edge = ids.slice(-5);
  if (offset && cursor && cursor.edge.length && !cursor.edge.some(id => ids.includes(id)) && ids.length) {
    // If upstream removed records, rewind instead of skipping an unverified boundary.
    next = Math.max(1, offset - 10);
    edge = [];
  } else if (last || !target.length || ids.some(id => target.includes(id))) {
    next = 0;
  } else if (!offset && cursor?.next) {
    const shift = ids.indexOf(cursor.head[0]);
    if (shift >= 0) {
      next = cursor.next + shift;
      edge = cursor.edge;
    }
  }
  if (next >= maxOffset) {
    console.warn(region, "battle recovery reached upstream offset limit");
    next = 0;
  }
  const payload = { head, target: next ? target : [], next, edge: next ? edge : [] };
  const expiresAt = new Date(Date.now() + week);
  const check = "battle-check:" + region;
  const [result] = await prisma.$transaction([
    prisma.battleSummary.createMany({data: rows, skipDuplicates:true}),
    prisma.apiCache.upsert({where:{key}, update:{payload,expiresAt},
      create:{key,category:"battle-recovery",payload,expiresAt}}),
    ...(!offset ? [prisma.apiCache.upsert({where:{key:check}, update:{expiresAt},
      create:{key:check,category:"battle-check",payload:{},expiresAt}})] : []),
  ]);
  return {inserted:result.count, pending:next > 0, offset, next};
}

// Revisit one page at the boundary as new battles shift upstream offsets.
// The upstream ceiling applies only to backfill, never to stored list queries.
export async function backfillRegion(region: AlbionRegion, delayMs = 3000, before?: () => Promise<void>) {
  const count = await prisma.battleSummary.count({ where: { region } });
  const turn = Math.floor(Date.now() / 300000);
  const slot = ["asia", "europe", "americas"].indexOf(region);
  const active = slot < 0 || turn % 3 === slot;
  const tick = slot < 0 ? turn : Math.floor(turn / 3);
  if (count >= maxOffset && !active) return 0;

  // Alternate gap checks with normal history scans, even during initial import.
  let start = count >= maxOffset
    ? tick % (maxOffset / pageSize) * pageSize
    : Math.max(0, Math.floor((count - 1) / pageSize) * pageSize);
  let pages = count >= maxOffset ? 2 : 3;
  if (active && tick % 2 && count > 1) {
    const gaps = await prisma.$queryRaw<{ pos: number; minutes: number }[]>`
      SELECT pos, floor(extract(epoch FROM gap) / 60)::int AS minutes FROM (
        SELECT (row_number() OVER w)::int pos, lag("startTime") OVER w - "startTime" AS gap
        FROM "BattleSummary" WHERE region = ${region}
        WINDOW w AS (ORDER BY "startTime" DESC, "battleId" DESC)
        ORDER BY "startTime" DESC, "battleId" DESC LIMIT 10000
      ) s WHERE gap >= interval '15 minutes' ORDER BY gap DESC, pos LIMIT 20`;
    if (gaps.length) {
      const gap = gaps[Math.floor(tick / 2) % gaps.length];
      start = Math.max(0, Math.floor((gap.pos - 1) / pageSize) - 1) * pageSize;
      pages = 2;
      console.log(region, "suspected battle gap (minutes)", gap.minutes, "offset", start);
    }
  }
  let inserted = 0;
  for (let offset = start; offset < Math.min(maxOffset, start + pages * pageSize); offset += pageSize) {
    if (before) await before();
    else if (delayMs) await wait(delayMs);
    const {rows, last} = await readPage(region, offset);
    inserted += (await prisma.battleSummary.createMany({data:rows,skipDuplicates:true})).count;
    if (last) break;
  }
  return inserted;
}
