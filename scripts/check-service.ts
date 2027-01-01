import { archiveVisitors } from "../src/lib/visitor-archive";
import { statfs } from "node:fs/promises";
import { prisma } from "../src/lib/db";

const probes = [
  ["/", "전투 기록실"], ["/battles", "battle-results"], ["/world", "월드맵"],
  ["/mobs", "몬스터 도감"], ["/events", "이벤트 도감"], ["/avalon", "아발론 지도"],
  ["/market", "골드"], ["/builder", "빌드"], ["/builds", "빌드 추천"],
] as const;

// One internal read per five-minute tick. No JS, visitor POST, names or query strings.
export async function checkService(now = Date.now()) {
  await archiveVisitors(prisma, now);
  const [path, marker] = probes[Math.floor(now / 300000) % probes.length];
  const started = Date.now();
  let status = 0, ok = false;
  try {
    const response = await fetch("http://127.0.0.1:3000" + path, {
      signal: AbortSignal.timeout(15000), redirect: "error",
    });
    status = response.status;
    ok = response.ok && (await response.text()).includes(marker);
  } catch { /* Log a failed probe without request details. */ }
  const ms = Date.now() - started;
  const fs = await statfs("/app");
  const [{ bytes }] = await prisma.$queryRaw<{bytes: bigint}[]>`SELECT pg_database_size(current_database()) AS bytes`;
  const collected = await prisma.apiCache.count({ where: {
    category: "battle-check", updatedAt: { gte: new Date(now - 900000) },
  } });
  const date = new Date(now + 9 * 3600000).toISOString().slice(0,10);
  const key = "ops:" + date + ":" + path;
  const prev = await prisma.apiCache.findUnique({ where: { key } });
  const stats = (prev?.payload ?? {}) as { checks?: number; errors?: number; totalMs?: number };
  const checks = (stats.checks ?? 0) + 1;
  const errors = (stats.errors ?? 0) + Number(!ok);
  const totalMs = (stats.totalMs ?? 0) + ms;
  const payload = { path, status, ms, checks, errors, totalMs,
    errorPct: Math.round(1000 * errors/checks)/10, averageMs: Math.round(totalMs/checks),
    dbBytes: Number(bytes), freeBytes: fs.bavail * fs.bsize, diskBytes: fs.blocks * fs.bsize,
    freshRegions: collected };
  await prisma.apiCache.upsert({ where: { key }, update: {payload},
    create: { key, category:"ops", payload, expiresAt: new Date(now + 31 * 86400000) } });
  await prisma.apiCache.deleteMany({where:{ category:"ops", expiresAt: {lt:new Date(now)} }});
  console.log("service", JSON.stringify(payload));
  if (!ok || collected < 3 || fs.bavail < fs.blocks * 0.1) process.exitCode = 1;
}
