import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeAiCoachProvider, generateValidatedRecommendation } from "@/lib/ai";
import { analyzeCharacterSnapshot } from "@/lib/albion/analytics";
import { GAME_KNOWLEDGE_SEED_RECORDS } from "@/lib/albion/providers/fixture-data";
import { FixtureAlbionDataProvider } from "@/lib/albion/providers/fixture-provider";
import type { AiBuildRecommendation } from "@/lib/ai";
import {
  addBuildSheetFeedback,
  BuildSheetError,
  createBuildSheet,
  createBuildSheetFromCoachMessage,
  getBuildSheetDetail,
} from "@/lib/build-sheets/service";
import { prisma } from "@/lib/db";

describe("BuildSheet Persistence & Revision Service", () => {
  let testCharacterId: string;
  let recommendation: AiBuildRecommendation;
  let sourceVersion: string;

  async function createCharacter(label: string) {
    return prisma.character.create({
      data: {
        externalId: `integration-${label}-${Date.now()}-${Math.random()}`,
        name: `Integration${label}`,
        normalizedName: `integration${label.toLowerCase()}`,
        region: "asia",
        isFixture: true,
        latestFreshness: "partial",
      },
    });
  }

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

    const albionProvider = new FixtureAlbionDataProvider();
    const snapshot = await albionProvider.getCharacterSnapshot(
      "asia",
      "KaelenVane",
    );
    expect(snapshot).not.toBeNull();
    const analysis = analyzeCharacterSnapshot(snapshot!);

    const ai = new FakeAiCoachProvider();
    const generated = await generateValidatedRecommendation(ai, {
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
    recommendation = generated.recommendation;
    sourceVersion = snapshot!.sourceVersion;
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
    const v1 = await createBuildSheet({
      characterId: testCharacterId,
      title: "테스트 빌드 시트 v1",
      status: "active",
      sourceDataVersion: sourceVersion,
      recommendation,
    });

    expect(v1.version).toBe(1);
    expect(v1.status).toBe("active");
    expect(v1.previousSheetId).toBeNull();

    const v2 = await createBuildSheet({
      characterId: testCharacterId,
      title: "테스트 빌드 시트 v2",
      status: "active",
      sourceDataVersion: sourceVersion,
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

    // Feedback is summarised into the preference profile even when the player
    // never confirmed preferences, so the next coaching turn can use it.
    const pref = await prisma.playerPreferenceProfile.findUnique({
      where: { characterId: testCharacterId },
    });
    expect(pref?.feedbackNotes).toHaveLength(1);
    expect(pref?.feedbackNotes[0]).toContain("도움됨");
  });

  it("keeps versions unique and a single active sheet under concurrent saves", async () => {
    const character = await createCharacter("Race");
    try {
      const created = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          createBuildSheet({
            characterId: character.id,
            title: `동시 저장 ${i}`,
            status: "active",
            sourceDataVersion: sourceVersion,
            recommendation,
          }),
        ),
      );

      const versions = created.map((s) => s.version).sort((a, b) => a - b);
      expect(versions).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

      const active = await prisma.buildSheet.count({
        where: { characterId: character.id, status: "active" },
      });
      expect(active).toBe(1);
    } finally {
      await prisma.character.delete({ where: { id: character.id } });
    }
  });

  it("rejects an unknown character and a previous sheet of another character", async () => {
    await expect(
      createBuildSheet({
        characterId: "missing-character",
        title: "없는 캐릭터",
        status: "active",
        sourceDataVersion: sourceVersion,
        recommendation,
      }),
    ).rejects.toMatchObject({ code: "CHARACTER_NOT_FOUND" });

    const other = await createCharacter("Other");
    try {
      const otherSheet = await createBuildSheet({
        characterId: other.id,
        title: "다른 캐릭터 시트",
        status: "active",
        sourceDataVersion: sourceVersion,
        recommendation,
      });
      await expect(
        createBuildSheet({
          characterId: testCharacterId,
          title: "잘못된 이전 버전",
          status: "active",
          sourceDataVersion: sourceVersion,
          recommendation,
          previousSheetId: otherSheet.id,
        }),
      ).rejects.toBeInstanceOf(BuildSheetError);
    } finally {
      await prisma.character.delete({ where: { id: other.id } });
    }
  });

  it("only saves recommendations from stored, validated assistant messages", async () => {
    const conversation = await prisma.coachingConversation.create({
      data: { characterId: testCharacterId, title: "통합 테스트 코칭" },
    });
    const assistant = await prisma.coachingMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: recommendation.summary,
        structuredInputJson: recommendation,
        sourceDataVersion: sourceVersion,
      },
    });
    const userMessage = await prisma.coachingMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: "사용자 메시지",
        structuredInputJson: recommendation,
        sourceDataVersion: sourceVersion,
      },
    });

    const sheet = await createBuildSheetFromCoachMessage({
      recommendationMessageId: assistant.id,
      title: "저장된 추천 기반 시트",
      status: "active",
    });
    expect(sheet.characterId).toBe(testCharacterId);
    expect(sheet.conversationId).toBe(conversation.id);
    expect(sheet.sourceDataVersion).toBe(sourceVersion);

    for (const id of [userMessage.id, "missing-message"]) {
      await expect(
        createBuildSheetFromCoachMessage({
          recommendationMessageId: id,
          title: "저장 불가",
          status: "active",
        }),
      ).rejects.toMatchObject({ code: "RECOMMENDATION_NOT_FOUND" });
    }
  });
});
