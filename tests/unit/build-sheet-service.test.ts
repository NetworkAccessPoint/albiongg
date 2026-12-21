import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeAiCoachProvider, generateValidatedRecommendation } from "@/lib/ai";
import { analyzeCharacterSnapshot } from "@/lib/albion/analytics";
import { GAME_KNOWLEDGE_SEED_RECORDS } from "@/lib/albion/providers/fixture-data";
import { FixtureAlbionDataProvider } from "@/lib/albion/providers/fixture-provider";
import {
  addBuildSheetFeedback,
  createBuildSheet,
  getBuildSheetDetail,
} from "@/lib/build-sheets/service";
import { prisma } from "@/lib/db";

describe("BuildSheet Persistence & Revision Service", () => {
  let testCharacterId: string;

  beforeAll(async () => {
    const created = await prisma.character.create({
      data: {
        externalId: `unit-test-char-${Date.now()}`,
        name: "UnitTestBrawler",
        normalizedName: "unittestbrawler",
        region: "asia",
        isFixture: true,
        latestFreshness: "partial",
      },
    });
    testCharacterId = created.id;
  });

  afterAll(async () => {
    if (testCharacterId) {
      await prisma.character.delete({
        where: { id: testCharacterId },
      });
    }
    await prisma.$disconnect();
  });

  it("creates versioned build sheets, supersedes prior active version, links previousSheetId, and saves feedback", async () => {
    const albionProvider = new FixtureAlbionDataProvider();
    const snapshot = await albionProvider.getCharacterSnapshot(
      "asia",
      "KaelenVane",
    );
    expect(snapshot).not.toBeNull();
    const analysis = analyzeCharacterSnapshot(snapshot!);

    const ai = new FakeAiCoachProvider();
    const { recommendation } = await generateValidatedRecommendation(ai, {
      characterName: "UnitTestBrawler",
      region: "asia",
      snapshot: snapshot!,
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
        targetContent: "미스트 (솔로)",
        partyPreference: "solo",
        preferredWeapons: [],
        dislikedWeapons: [],
        desiredPlaystyle: null,
        comfortLevel: "beginner",
        constraints: [],
        feedbackNotes: [],
      },
      conversationHistory: [],
      userMessage: "솔로 미스트 빌드 추천",
    });

    const v1 = await createBuildSheet({
      characterId: testCharacterId,
      title: "테스트 빌드 시트 v1",
      status: "active",
      sourceDataVersion: snapshot!.sourceVersion,
      recommendation,
    });

    expect(v1.version).toBe(1);
    expect(v1.status).toBe("active");
    expect(v1.previousSheetId).toBeNull();

    const v2 = await createBuildSheet({
      characterId: testCharacterId,
      title: "테스트 빌드 시트 v2",
      status: "active",
      sourceDataVersion: snapshot!.sourceVersion,
      recommendation,
    });

    expect(v2.version).toBe(2);
    expect(v2.status).toBe("active");
    expect(v2.previousSheetId).toBe(v1.id);

    const v1Reloaded = await getBuildSheetDetail(v1.id);
    expect(v1Reloaded?.status).toBe("superseded");

    const feedback = await addBuildSheetFeedback(v2.id, {
      helpful: true,
      reasonTag: "운영 설명이 명확함",
      comment: "전투도끼와 곰발바닥 난이도 구분이 유익했습니다.",
    });
    expect(feedback?.helpful).toBe(true);

    const v2Detail = await getBuildSheetDetail(v2.id);
    expect(v2Detail?.revisions).toHaveLength(2);
    expect(v2Detail?.feedbackEntries).toHaveLength(1);
    expect(v2Detail?.feedbackEntries[0]?.comment).toContain("난이도 구분");
  });
});
