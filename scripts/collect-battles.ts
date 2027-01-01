import { checkService } from "./check-service";
import { prisma } from "../src/lib/db";
import { runCycle } from "../src/lib/albion/battle-cycle";

async function main() {
  await runCycle();

  // Bound each cleanup and preserve the latest observation of every character.
  await prisma.$executeRaw`
    DELETE FROM "CharacterSnapshot" WHERE id IN (
      SELECT s.id FROM "CharacterSnapshot" s
      WHERE s.source = 'albion-gameinfo-api' AND s."createdAt" < now() - interval '90 days'
        AND EXISTS (SELECT 1 FROM "CharacterSnapshot" newer
          WHERE newer."characterId" = s."characterId" AND newer."fetchedAt" > s."fetchedAt")
      LIMIT 100
    )`;
}

function report(region: string, error: unknown) {
  console.error(region, error instanceof Error ? error.message : "collection failed");
  process.exitCode = 1;
}

main().catch(error => report("collector", error))
  .then(() => checkService().catch(error => report("service", error)))
  .finally(() => prisma.$disconnect());
