import { prisma } from "../src/lib/db";
import { collectRegion, pruneBattles } from "../src/lib/albion/battle-collector";

async function main() {
  const mode = process.argv[2];
  for (const region of ["asia", "europe", "americas"] as const) {
    try {
      const expired = await pruneBattles(region);
      const count = mode === "--seed"
        ? await collectRegion(region, true, 500, 500)
        : await collectRegion(region, mode === "--backfill");
      console.log(region, "inserted", count, "expired", expired);
    } catch (error) {
      console.error(region, error instanceof Error ? error.message : "collection failed");
      process.exitCode = 1;
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
