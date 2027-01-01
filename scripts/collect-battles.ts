import { checkService } from "./check-service";
import { prisma } from "../src/lib/db";
import { backfillRegion, collectRegion, pruneBattles } from "../src/lib/albion/battle-collector";
import type { AlbionRegion } from "../src/lib/albion/types";

const pauseKey = "battle-history-pause";

async function pauseHistory(region: string) {
  const expiresAt = new Date(Date.now() + 3600000);
  await prisma.apiCache.upsert({ where: { key: pauseKey }, update: { expiresAt },
    create: { key: pauseKey, category: "history-pause", payload: {}, expiresAt } });
  console.warn(region, "HTTP 429, pausing history requests for one hour");
}

async function main() {
  const ready: AlbionRegion[] = [];
  for (const region of ["asia", "europe", "americas"] as const) {
    try {
      const expired = await pruneBattles(region);
      const seeded = await prisma.battleSummary.findFirst({ where: { region }, select: { battleId: true } });
      const count = seeded ? await collectRegion(region) : 0;
      if (seeded) {
        const key = "battle-check:" + region;
        const expiresAt = new Date(Date.now() + 86400000);
        await prisma.apiCache.upsert({ where: { key }, update: { expiresAt },
          create: { key, category: "battle-check", payload: {}, expiresAt } });
      }
      console.log(region, "inserted", count, "expired", expired);
      ready.push(region);
    } catch (error) {
      if (error instanceof Error && error.message.includes("HTTP 429")) await pauseHistory(region);
      report(region, error);
    }
  }

  // Bound each cleanup and preserve the latest observation of every character.
  await prisma.$executeRaw`
    DELETE FROM "CharacterSnapshot" WHERE id IN (
      SELECT s.id FROM "CharacterSnapshot" s
      WHERE s.source = 'albion-gameinfo-api' AND s."createdAt" < now() - interval '90 days'
        AND EXISTS (SELECT 1 FROM "CharacterSnapshot" newer
          WHERE newer."characterId" = s."characterId" AND newer."fetchedAt" > s."fetchedAt")
      LIMIT 100
    )`;

  // Prioritize recent battles on all servers before spending requests on history.
  const pause = await prisma.apiCache.findUnique({ where: { key: pauseKey } });
  if (pause && pause.expiresAt.getTime() > Date.now()) return;
  for (const region of ready) {
    try {
      console.log(region, "history", await backfillRegion(region));
    } catch (error) {
      if (error instanceof Error && error.message.includes("HTTP 429")) {
        await pauseHistory(region);
        break;
      }
      report(region, error);
    }
  }
}

function report(region: string, error: unknown) {
  console.error(region, error instanceof Error ? error.message : "collection failed");
  process.exitCode = 1;
}

main().catch(error => report("collector", error))
  .then(() => checkService().catch(error => report("service", error)))
  .finally(() => prisma.$disconnect());
