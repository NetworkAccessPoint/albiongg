import { expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { FICTIONAL_CHARACTER_FIXTURES } from "@/lib/albion/providers/fixture-data";
import { syncAndGetCharacterProfile } from "@/lib/albion/character-service";
import { fetchLiveCharacterSnapshot } from "@/lib/albion/live-adapter";
vi.mock("@/lib/albion/live-adapter", () => ({ fetchLiveCharacterSnapshot: vi.fn() }));

it("merges simultaneous requests, keeps actual changes and stores analysis atomically", async () => {
  const externalId = "test-" + crypto.randomUUID();
  const base = { ...FICTIONAL_CHARACTER_FIXTURES[0], externalId, name: externalId, guild: null,
    isFixture: false, source: "albion-gameinfo-api" };
  let fame = 5;
  vi.mocked(fetchLiveCharacterSnapshot).mockImplementation(async () => ({
    ...base, fetchedAt: new Date().toISOString(), combatSummary: { ...base.combatSummary, killFame: fame },
  }));
  const query = () => syncAndGetCharacterProfile("asia", externalId, { allowLive: true });
  const where = { character: { externalId } };
  try {
    await Promise.all([query(), query(), query()]);
    expect(fetchLiveCharacterSnapshot).toHaveBeenCalledOnce();
    await query();
    expect(await prisma.characterSnapshot.count({ where })).toBe(1);
    fame++;
    await query();
    expect(await prisma.characterAnalysis.count({ where })).toBe(2);
  } finally {
    await prisma.character.deleteMany({ where: { externalId } });
  }
});

it("distinguishes a temporary upstream failure from a missing character and permits a retry", async () => {
  const query = () => syncAndGetCharacterProfile("asia", "AbsentExample", {allowLive:true});
  vi.mocked(fetchLiveCharacterSnapshot).mockRejectedValueOnce(new Error("HTTP 429")).mockResolvedValueOnce(null);
  await expect(query()).rejects.toThrow("공식 서버");
  await expect(query()).resolves.toBeNull();
});
