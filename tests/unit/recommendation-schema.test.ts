import { describe, expect, it, vi } from "vitest";
import {
  AiProviderError,
  FakeAiCoachProvider,
  buildEvidenceRegistry,
  generateValidatedRecommendation,
  validateRecommendationPayload,
  type AiCoachProvider,
  type CoachGenerationContext,
} from "@/lib/ai";
import { analyzeCharacterSnapshot } from "@/lib/albion/analytics";
import { GAME_KNOWLEDGE_SEED_RECORDS } from "@/lib/albion/providers/fixture-data";
import { FixtureAlbionDataProvider } from "@/lib/albion/providers/fixture-provider";

async function createSampleContext(): Promise<CoachGenerationContext> {
  const albionProvider = new FixtureAlbionDataProvider();
  const snapshot = await albionProvider.getCharacterSnapshot("asia", "KaelenVane");
  if (!snapshot) throw new Error("Missing fixture KaelenVane");
  const analysis = analyzeCharacterSnapshot(snapshot);

  return {
    characterName: snapshot.name,
    region: snapshot.region,
    snapshot,
    analysis,
    knowledgeRecords: GAME_KNOWLEDGE_SEED_RECORDS.map((k) => ({
      id: k.id,
      category: k.category,
      title: k.title,
      patchVersion: k.patchVersion,
      summary: k.summary,
      difficulty: k.difficulty,
      intendedContent: k.intendedContent,
      detailsJson: k.detailsJson,
    })),
    preferences: {
      targetContent: "미스트 솔로 및 소규모 로밍",
      partyPreference: "solo",
      preferredWeapons: ["전투도끼 (1H Battleaxe)"],
      dislikedWeapons: [],
      desiredPlaystyle: "지속전 안정성",
      comfortLevel: "intermediate",
      constraints: [],
      feedbackNotes: [],
    },
    conversationHistory: [],
    userMessage: "솔로 미스트와 소규모 로밍에 맞는 도끼 빌드를 추천해 주세요.",
  };
}

describe("AI Recommendation Schema & Single-Repair Orchestrator", () => {
  it("validates FakeAiCoachProvider output with 2 distinct learning difficulties and grounded evidence", async () => {
    const context = await createSampleContext();
    const provider = new FakeAiCoachProvider();

    const result = await generateValidatedRecommendation(provider, context);

    expect(result.repaired).toBe(false);
    expect(result.recommendation.recommended_builds).toHaveLength(2);

    const difficulties = new Set(
      result.recommendation.recommended_builds.map((b) => b.learning_difficulty),
    );
    expect(difficulties.size).toBe(2);
    expect(result.recommendation.evidence.length).toBeGreaterThanOrEqual(4);
    expect(result.recommendation.confidence).toBeGreaterThanOrEqual(0);
    expect(result.recommendation.confidence).toBeLessThanOrEqual(1);
  });

  it("rejects recommendations with ungrounded evidence ref_ids", async () => {
    const context = await createSampleContext();
    const fake = new FakeAiCoachProvider();
    const validRaw = await fake.generateRawRecommendation(context);
    const parsed = JSON.parse(validRaw.rawText) as Record<string, unknown>;

    parsed.evidence = [
      {
        source_type: "game_knowledge",
        ref_id: "gk_non_existent_hallucinated_id",
        detail: "존재하지 않는 근거",
      },
    ];

    const registry = buildEvidenceRegistry(context);
    const validation = validateRecommendationPayload(parsed, registry);

    expect(validation.ok).toBe(false);
    expect(
      validation.issues.some((i) => i.includes("gk_non_existent_hallucinated_id")),
    ).toBe(true);
  });

  it("allows exactly one repair request when initial output fails schema validation", async () => {
    const context = await createSampleContext();
    const fake = new FakeAiCoachProvider();
    const validResponse = await fake.generateRawRecommendation(context);

    const repairSpy = vi.fn().mockResolvedValue(validResponse);
    const flakyProvider: AiCoachProvider = {
      providerName: "test-flaky",
      modelName: "test-v1",
      generateRawRecommendation: vi.fn().mockResolvedValue({
        rawText: '{"summary":"incomplete"}',
        providerName: "test-flaky",
        modelName: "test-v1",
      }),
      repairRawRecommendation: repairSpy,
    };

    const result = await generateValidatedRecommendation(flakyProvider, context);

    expect(result.repaired).toBe(true);
    expect(repairSpy).toHaveBeenCalledTimes(1);
  });

  it("throws typed REPAIR_FAILED error without retrying repair a second time", async () => {
    const context = await createSampleContext();
    const repairSpy = vi.fn().mockResolvedValue({
      rawText: "still not json",
      providerName: "test-broken",
      modelName: "test-v1",
    });

    const brokenProvider: AiCoachProvider = {
      providerName: "test-broken",
      modelName: "test-v1",
      generateRawRecommendation: vi.fn().mockResolvedValue({
        rawText: "not json at all",
        providerName: "test-broken",
        modelName: "test-v1",
      }),
      repairRawRecommendation: repairSpy,
    };

    await expect(
      generateValidatedRecommendation(brokenProvider, context),
    ).rejects.toMatchObject({
      name: "AiProviderError",
      code: "REPAIR_FAILED",
    } satisfies Partial<AiProviderError>);

    expect(repairSpy).toHaveBeenCalledTimes(1);
  });
});
