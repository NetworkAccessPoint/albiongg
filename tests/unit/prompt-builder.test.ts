import { describe, expect, it } from "vitest";
import {
  buildCoachDataPayload,
  RECOMMENDATION_OUTPUT_TEMPLATE,
} from "@/lib/ai/prompt-builder";
import { aiBuildRecommendationSchema } from "@/lib/ai/schemas";
import { analyzeCharacterSnapshot } from "@/lib/albion/analytics";
import { FixtureAlbionDataProvider } from "@/lib/albion/providers/fixture-provider";
import { toAnsweredHistory } from "@/lib/coach/coach-service";

describe("coach prompt payload", () => {
  it("ships an output template that satisfies the recommendation schema", () => {
    expect(
      aiBuildRecommendationSchema.safeParse(RECOMMENDATION_OUTPUT_TEMPLATE)
        .success,
    ).toBe(true);
  });

  it("includes the output contract, allowed evidence ids and prior feedback", async () => {
    const snapshot = await new FixtureAlbionDataProvider().getCharacterSnapshot(
      "asia",
      "KaelenVane",
    );
    const analysis = analyzeCharacterSnapshot(snapshot!);

    const payload = JSON.parse(
      buildCoachDataPayload({
        characterName: "KaelenVane",
        region: "asia",
        snapshot: snapshot!,
        analysis,
        knowledgeRecords: [
          {
            id: "gk_test",
            category: "weapon",
            title: "테스트",
            patchVersion: "p1",
            summary: "요약",
            difficulty: null,
            intendedContent: [],
            detailsJson: {},
          },
        ],
        preferences: {
          targetContent: "미스트 (솔로)",
          partyPreference: null,
          preferredWeapons: [],
          dislikedWeapons: [],
          desiredPlaystyle: null,
          comfortLevel: null,
          constraints: [],
          feedbackNotes: ["v1 (아쉬움) 너무 어려움"],
        },
        conversationHistory: [],
        userMessage: "추천해 주세요",
      }),
    );

    expect(payload.output_template).toEqual(RECOMMENDATION_OUTPUT_TEMPLATE);
    expect(payload.output_format_rules.length).toBeGreaterThan(0);
    expect(payload.allowed_evidence_ref_ids).toEqual({
      character_analysis: analysis.evidenceRefs.map((e) => e.signalId),
      game_knowledge: ["gk_test"],
      user_preference: ["pref_target_content"],
    });
    expect(payload.prior_build_feedback_data).toEqual([
      "v1 (아쉬움) 너무 어려움",
    ]);
  });
});

describe("toAnsweredHistory", () => {
  it("drops user turns that never got an assistant reply", () => {
    expect(
      toAnsweredHistory([
        { role: "user", content: "실패한 요청" },
        { role: "user", content: "재시도" },
        { role: "assistant", content: "답변" },
        { role: "user", content: "응답 없는 마지막 요청" },
      ]),
    ).toEqual([
      { role: "user", content: "재시도" },
      { role: "assistant", content: "답변" },
    ]);
  });
});
