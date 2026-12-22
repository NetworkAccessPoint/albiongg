import "./load-env";
import { prisma } from "../src/lib/db";
import {
  ensureGameKnowledgeSeeded,
  syncAndGetCharacterProfile,
} from "../src/lib/albion/character-service";

async function main() {
  console.log("[seed] Seeding GameKnowledgeRecord catalog...");
  await ensureGameKnowledgeSeeded();

  console.log("[seed] Syncing fictional fixture character KaelenVane (asia)...");
  const profile = await syncAndGetCharacterProfile("asia", "KaelenVane");
  if (!profile) {
    throw new Error("Failed to seed fictional fixture character KaelenVane");
  }

  console.log(
    `[seed] Seeded character ${profile.character.name} (${profile.character.region}) with confidence ${profile.analysis.confidence}`,
  );
}

main()
  .catch((err) => {
    console.error("[seed] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
