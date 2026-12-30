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

export async function collectRegion(
  region: AlbionRegion,
  backfill = false,
  delayMs = 2000,
  endOffset = maxOffset,
  startOffset = 0,
) {
  const cutoff = Date.now() - week;
  let inserted = 0;
  const pending = [];
  for (let offset = startOffset; offset < endOffset; offset += pageSize) {
    if ((offset || backfill) && delayMs) await wait(delayMs);
    const url = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/battles?sort=recent&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: "error" });
    if (!res.ok) throw new Error(`Killboard HTTP ${res.status} at offset ${offset}`);
    const raw: unknown = await res.json();
    if (!Array.isArray(raw)) throw new Error("Invalid battle list");
    const items = normalizeBattles(region, raw);
    if (raw.length && !items.length) throw new Error("Invalid battle records");
    const now = Date.now();
    const rows = items.flatMap(({ id, startTime, ...summary }) => {
      const time = Date.parse(startTime);
      if (!(time >= cutoff && time <= now)) return [];
      return [{ ...summary, battleId: BigInt(id), startTime: new Date(time) }];
    });
    const last = raw.length < pageSize || offset + pageSize >= endOffset ||
      items.every(b => Date.parse(b.startTime) < cutoff);
    // Only stop on a fully known page. A busy five-minute interval may span many pages.
    if (!backfill && !last && rows.length === pageSize) {
      const known = await prisma.battleSummary.count({
        where: { region, battleId: { in: rows.map(row => row.battleId) } },
      });
      if (known === pageSize) break;
    }
    pending.push(...rows);
    // Commit backfill progressively. Keep incremental scans atomic so a failed
    // page doesn't leave an apparent overlap before a gap on the next run.
    if (backfill && pending.length) {
      inserted += (await prisma.battleSummary.createMany({
        data: pending, skipDuplicates: true,
      })).count;
      pending.length = 0;
    }
    if (last) break;
  }
  if (pending.length) {
    inserted += (await prisma.battleSummary.createMany({
      data: pending, skipDuplicates: true,
    })).count;
  }
  return inserted;
}

// Revisit one page at the boundary as new battles shift upstream offsets.
// The upstream ceiling applies only to backfill, never to stored list queries.
export async function backfillRegion(region: AlbionRegion, delayMs = 3000) {
  const count = await prisma.battleSummary.count({ where: { region } });
  if (count >= maxOffset) {
    // Rotate one server per tick. Recent collection above always runs on all servers.
    const turn = Math.floor(Date.now() / 300000);
    const slot = ["asia", "europe", "americas"].indexOf(region);
    if (slot >= 0 && turn % 3 !== slot) return 0;
    // Recheck a suspected gap, rotating through older pages even after initial backfill.
    const gaps = await prisma.$queryRaw<{ pos: number }[]>`
      SELECT pos FROM (SELECT (row_number() OVER w)::int pos,
        lag("startTime") OVER w - "startTime" AS gap
        FROM "BattleSummary" WHERE region = ${region}
        WINDOW w AS (ORDER BY "startTime" DESC, "battleId" DESC) LIMIT 10000) s
      WHERE gap > interval '30 minutes' ORDER BY gap DESC LIMIT 20`;
    const tick = slot < 0 ? turn : Math.floor(turn / 3);
    const page = gaps.length && tick % 2
      ? Math.floor((gaps[Math.floor(tick / 2) % gaps.length].pos - 1) / pageSize)
      : Math.floor(tick / 2) % (maxOffset / pageSize);
    const offset = Math.max(0, page - 1) * pageSize;
    return collectRegion(region, true, delayMs, Math.min(offset + 2 * pageSize, maxOffset), offset);
  }
  const start = Math.max(0, Math.floor((count - 1) / pageSize) * pageSize);
  const end = Math.min(maxOffset, start + 3 * pageSize);
  return collectRegion(region, true, delayMs, end, start);
}
