import { prisma } from "../src/lib/db";
import { backfillRegion, collectRegion, pruneBattles } from "../src/lib/albion/battle-collector";
import type { AlbionRegion } from "../src/lib/albion/types";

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
  for (const region of ready) {
    try {
      console.log(region, "history", await backfillRegion(region));
    } catch (error) {
      report(region, error);
      if (error instanceof Error && error.message.includes("HTTP 429")) break;
    }
  }
}

function report(region: string, error: unknown) {
  console.error(region, error instanceof Error ? error.message : "collection failed");
  process.exitCode = 1;
}

main().catch(error => report("collector", error)).finally(() => prisma.$disconnect());
