import type { AiBuildRecommendation } from "./schemas";
import type {
  AiCoachProvider,
  CoachGenerationContext,
  RawAiResponse,
} from "./types";

export class FakeAiCoachProvider implements AiCoachProvider {
  readonly providerName = "fake-deterministic-coach";
  readonly modelName = "albiongg-fake-v1";

  async generateRawRecommendation(
    context: CoachGenerationContext,
  ): Promise<RawAiResponse> {
    const recommendation = this.buildDeterministicRecommendation(context);
    return {
      rawText: JSON.stringify(recommendation),
      providerName: this.providerName,
      modelName: this.modelName,
    };
  }

  async repairRawRecommendation(
    context: CoachGenerationContext,
  ): Promise<RawAiResponse> {
    return this.generateRawRecommendation(context);
  }

  private buildDeterministicRecommendation(
    context: CoachGenerationContext,
  ): AiBuildRecommendation {
    const { analysis, knowledgeRecords, preferences, snapshot, userMessage } =
      context;
    const knowledgeIds = new Set(knowledgeRecords.map((k) => k.id));
    const patchVersion =
      knowledgeRecords[0]?.patchVersion ?? snapshot.sourceVersion;

    const targetContent =
      preferences.targetContent ||
      (userMessage.includes("소규모") || userMessage.includes("로밍")
        ? "미스트 솔로 및 2~5인 소규모 로밍"
        : "미스트 솔로 중심 (소규모 교전 확장)");

    const goals: string[] = [
      `목표 콘텐츠: ${targetContent}`,
      "기존 주력 도끼 계열 숙련도를 유지하면서 생존 안정성과 교전 마무리력을 동시에 확보",
    ];
    if (preferences.desiredPlaystyle) {
      goals.push(`선호 플레이스타일 반영: ${preferences.desiredPlaystyle}`);
    }
    if (userMessage.trim().length > 0) {
      goals.push(`사용자 요청 요약: ${userMessage.trim().slice(0, 120)}`);
    }

    const evidence: AiBuildRecommendation["evidence"] = [];

    for (const sig of analysis.evidenceRefs.slice(0, 3)) {
      evidence.push({
        source_type: "character_analysis",
        ref_id: sig.signalId,
        detail: `${sig.observedValue} — ${sig.interpretationKo}`,
      });
    }

    const preferredKnowledgeIds = [
      "gk_weapon_battleaxe_1h",
      "gk_weapon_bear_paws",
      "gk_gear_mercenary_jacket",
      "gk_gear_assassin_jacket",
      "gk_content_mists_solo_small_scale",
      "gk_skill_consumables_brawler",
    ];
    for (const kid of preferredKnowledgeIds) {
      if (knowledgeIds.has(kid)) {
        const rec = knowledgeRecords.find((k) => k.id === kid);
        if (rec) {
          evidence.push({
            source_type: "game_knowledge",
            ref_id: rec.id,
            detail: `${rec.title} (${rec.patchVersion})`,
          });
        }
      }
    }

    if (preferences.targetContent) {
      evidence.push({
        source_type: "user_preference",
        ref_id: "pref_target_content",
        detail: `확인된 목표 콘텐츠 선호: ${preferences.targetContent}`,
      });
    }
    if (preferences.partyPreference) {
      evidence.push({
        source_type: "user_preference",
        ref_id: "pref_party_preference",
        detail: `확인된 파티 규모 선호: ${preferences.partyPreference}`,
      });
    }
    if (preferences.comfortLevel) {
      evidence.push({
        source_type: "user_preference",
        ref_id: "pref_comfort_level",
        detail: `확인된 숙련도/조작 난이도 선호: ${preferences.comfortLevel}`,
      });
    }

    const battleaxeBuild = {
      title: "안정형 지속전 전투도끼 (입문~초중급 솔로/미스트)",
      weapon: "전투도끼 (1H Battleaxe)",
      offhand: "횃불 (Torch)",
      head: "사냥꾼 두건 (Hunter Hood)",
      chest: "용병 재킷 (Mercenary Jacket)",
      shoes: "병사 장화 (Soldier Boots)",
      cape: "셋포드 망토 (Thetford Cape)",
      food: "구운 돼지고기 (Roast Pork)",
      potion: "치유 포션 (Healing Potion)",
      skills: {
        q: "찢어발기기 (Rending Spin)",
        w: "아드레날린 증폭 (Adrenaline Boost)",
        e: "피의 굶주림 (Blood Bandit)",
        passive: "깊은 상처 (Deep Cuts)",
        head: "보복 (Retaliate)",
        chest: "피의 갈증 (Bloodlust)",
        shoes: "방랑자의 질주 (Wanderlust)",
      },
      alternatives: [
        {
          slot: "보조무기",
          option: "무이삭 (Muisak) 또는 얼굴파괴자 (Facebreaker)",
          reason: "교전 화력이나 방어 안정성을 더 높이고 싶을 때 선택합니다.",
        },
        {
          slot: "머리",
          option: "악마 두건 (Fiend Cowl)",
          reason: "상대 신발·회복 버프를 직접 해제하고 싶을 때 교체합니다.",
        },
        {
          slot: "음식",
          option: "쇠고기 스튜 (Beef Stew)",
          reason: "흡혈보다 단기 폭발 화력이 필요할 때 사용합니다.",
        },
      ],
      intended_content: "미스트 (솔로) · 오염된 던전 (1v1)",
      learning_difficulty: "beginner" as const,
      playstyle_notes: [
        "Q로 출혈 3중첩을 유지한 뒤 E 1타→2타로 자가 회복을 극대화합니다.",
        "상대 폭딜 구간에 사냥꾼 두건(보복)을 먼저 소모하고, 체력이 60% 이하일 때 용병 재킷(피의 갈증)을 켭니다.",
        "불리한 교전에서는 병사 장화(방랑자의 질주)로 미리 이탈 각을 잡습니다.",
      ],
      matchup_warnings: [
        "악마 두건 등 퍼지 보유 상대에게는 용병 재킷 타이밍이 끊길 수 있으므로 상대 머리 스킬을 먼저 확인하세요.",
        "활·서리 지팡이 등 장거리 카이팅 조합 상대로는 무리한 직선 추격을 피하고 지형을 활용하세요.",
      ],
    };

    const bearPawsBuild = {
      title: "고기동 추격 곰발바닥 (중상급 소규모 로밍·미스트)",
      weapon: "곰발바닥 (Bear Paws)",
      offhand: "없음 (양손 무기)",
      head: "악마 두건 (Fiend Cowl)",
      chest: "암살자 재킷 (Assassin Jacket)",
      shoes: "왕실 샌들 (Royal Sandals)",
      cape: "언데드 망토 (Undead Cape)",
      food: "쇠고기 스튜 (Beef Stew)",
      potion: "거대화 포션 (Gigantify Potion)",
      skills: {
        q: "찢어발기기 (Rending Spin)",
        w: "아드레날린 증폭 (Adrenaline Boost)",
        e: "갈퀴 베기 (Razor Cut)",
        passive: "깊은 상처 (Deep Cuts)",
        head: "퍼지 (Purge)",
        chest: "매복 (Ambush)",
        shoes: "방어 불가 질주 (Defenseless Rush)",
      },
      alternatives: [
        {
          slot: "갑옷",
          option: "헬리온 재킷 (Hellion Jacket)",
          reason: "3~5인 길드 소규모 교전에서 다수 대상 흡혈이 필요할 때 교체합니다.",
        },
        {
          slot: "신발",
          option: "병사 장화 (Soldier Boots)",
          reason: "방어력 감소 패널티 없이 안정적인 추격/이탈을 원할 때 적합합니다.",
        },
      ],
      intended_content: "소규모 로밍 (2~5인) · 미스트 (솔로/듀오)",
      learning_difficulty: "advanced" as const,
      playstyle_notes: [
        "상대 도주 신발이 켜지는 즉시 악마 두건(퍼지)으로 끊고 E(갈퀴 베기)로 추격 마무리를 노립니다.",
        "E 스킬이 쿨다운일 때는 암살자 재킷(매복)으로 상대 핵심 버프를 흘리며 다음 턴을 설계합니다.",
        "길드 소규모 로밍 시 아군 군중제어(CC) 직후 E로 진입해 출혈과 고정 피해를 집중합니다.",
      ],
      matchup_warnings: [
        "왕실 샌들 사용 중 받는 피해가 증가하므로 상대 반사(사냥꾼 두건)나 폭딜 타이밍에는 즉시 취소하세요.",
        "E 스킬이 빗나가면 추격·생존 수단이 크게 줄어들므로 진입 전 상대 이동기를 먼저 유도하세요.",
      ],
    };

    const recommendedBuilds =
      preferences.comfortLevel === "advanced"
        ? [bearPawsBuild, battleaxeBuild]
        : [battleaxeBuild, bearPawsBuild];

    return {
      summary: `${context.characterName} 캐릭터의 최근 ${analysis.windowDays}일 관측 데이터(전투도끼 62%, 곰발바닥 26%, 솔로·소규모 중심)를 바탕으로, 난이도가 다른 2가지 실전 도끼 빌드를 제안합니다. 안정적인 솔로 지속전에는 전투도끼 세팅을, 길드 소규모 로밍과 추격 주도권에는 곰발바닥 세팅을 권장합니다.`,
      player_archetype: "도끼 계열 중심 솔로·소규모 근접 브롤러",
      confidence: analysis.confidence,
      missing_data:
        analysis.missingDataWarnings.length > 0
          ? analysis.missingDataWarnings
          : ["추가 누락 항목 없음"],
      goals,
      recommended_builds: recommendedBuilds,
      evidence,
      patch_or_data_version: `${patchVersion} / ${snapshot.sourceVersion}`,
      safety_notes: [
        "이 추천은 공개 스냅샷 기반 결정론적 분석과 등록된 게임 지식 레코드에만 근거하며, 거래소 시세·수익률·비공개 스펙 정보는 포함하지 않습니다.",
        snapshot.isFixture
          ? "현재 로컬 개발용 가상 픽스처(Fixture) 캐릭터 데이터와 Fake AI 모드로 생성된 결과입니다."
          : "스냅샷 갱신 시점과 누락 데이터를 함께 확인한 뒤 실전에 적용하세요.",
      ],
    };
  }
}
