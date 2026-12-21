import type { NormalizedCharacterSnapshot } from "../types";

export const FIXTURE_SOURCE_NAME = "fixture-albion-provider";
export const FIXTURE_SOURCE_VERSION = "fixture-2026.03-r1";
export const GAME_KNOWLEDGE_PATCH_VERSION = "albion-kb-2026.03";

/**
 * Fictional character fixture for local development and automated tests.
 * Never represents a real Albion Online player.
 */
export const FICTIONAL_CHARACTER_FIXTURES: NormalizedCharacterSnapshot[] = [
  {
    externalId: "fixture-asia-kaelenvane-001",
    name: "KaelenVane",
    region: "asia",
    isFixture: true,
    fixtureNotice:
      "이 프로필은 개발 및 검증용 가상 픽스처 캐릭터입니다. 실제 알비온 온라인 플레이어 데이터가 아닙니다.",
    source: FIXTURE_SOURCE_NAME,
    sourceVersion: FIXTURE_SOURCE_VERSION,
    fetchedAt: "2026-03-18T11:30:00.000Z",
    freshnessState: "partial",
    windowDays: 14,
    guild: {
      externalId: "fixture-guild-ironbound-001",
      name: "Ironbound Vanguard",
      region: "asia",
      allianceTag: "IRON",
      memberCount: 42,
      focusSummary: "미스트 솔로 교전 및 3~5인 소규모 로밍 중심 길드",
      roleInGuild: "로밍 브롤러",
    },
    combatSummary: {
      killFame: 8420000,
      deathFame: 3150000,
      pveFame: 19400000,
      gatheringFame: 680000,
      soloKills: 18,
      smallScaleKills: 14,
      zvzKills: 2,
      deathsCount: 11,
      avgPartySize: 2.1,
      activeDays14d: 11,
    },
    loadouts: [
      {
        weaponId: "1h_battleaxe",
        weaponName: "전투도끼 (1H Battleaxe)",
        weaponLine: "도끼",
        usageCount: 21,
        usageShare: 0.62,
        killCount: 22,
        deathCount: 6,
        avgItemPower: 1185,
        primaryOffhand: "횃불 (Torch)",
        primaryHead: "사냥꾼 두건 (Hunter Hood)",
        primaryChest: "용병 재킷 (Mercenary Jacket)",
        primaryShoes: "병사 장화 (Soldier Boots)",
        lastSeenAt: "2026-03-18T09:40:00.000Z",
      },
      {
        weaponId: "bear_paws",
        weaponName: "곰발바닥 (Bear Paws)",
        weaponLine: "도끼",
        usageCount: 9,
        usageShare: 0.26,
        killCount: 9,
        deathCount: 3,
        avgItemPower: 1210,
        primaryOffhand: null,
        primaryHead: "악마 두건 (Fiend Cowl)",
        primaryChest: "암살자 재킷 (Assassin Jacket)",
        primaryShoes: "왕실 샌들 (Royal Sandals)",
        lastSeenAt: "2026-03-17T14:20:00.000Z",
      },
      {
        weaponId: "dual_swords",
        weaponName: "쌍검 (Dual Swords)",
        weaponLine: "검",
        usageCount: 4,
        usageShare: 0.12,
        killCount: 3,
        deathCount: 2,
        avgItemPower: 1140,
        primaryOffhand: null,
        primaryHead: "사냥꾼 두건 (Hunter Hood)",
        primaryChest: "용병 재킷 (Mercenary Jacket)",
        primaryShoes: "병사 장화 (Soldier Boots)",
        lastSeenAt: "2026-03-12T16:10:00.000Z",
      },
    ],
    missingFields: [
      "food_potion_history",
      "weapon_spec_levels",
      "zvz_attendance_logs",
    ],
    rawPayload: {
      fixtureNote: "Fictional normalized audit snapshot for KaelenVane",
      sampledKillEvents: 34,
      sampledDeathEvents: 11,
      observabilityWindowDays: 14,
    },
  },
];

export interface GameKnowledgeSeedItem {
  id: string;
  category: "weapon" | "gear" | "skill" | "content" | "matchup";
  slug: string;
  title: string;
  patchVersion: string;
  summary: string;
  tags: string[];
  difficulty: "beginner" | "intermediate" | "advanced" | null;
  intendedContent: string[];
  detailsJson: Record<string, unknown>;
}

export const GAME_KNOWLEDGE_SEED_RECORDS: GameKnowledgeSeedItem[] = [
  {
    id: "gk_weapon_battleaxe_1h",
    category: "weapon",
    slug: "weapon-battleaxe-1h",
    title: "전투도끼 (1H Battleaxe) — 지속전 솔로/소규모 브롤러",
    patchVersion: GAME_KNOWLEDGE_PATCH_VERSION,
    summary:
      "출혈 중첩과 피의 굶주림(E) 2타 흡혈을 중심으로 1v1 미스트 및 소규모 교전에서 안정적인 지속전을 수행하는 한손 도끼입니다.",
    tags: ["axe", "brawler", "sustain", "solo", "small_scale"],
    difficulty: "beginner",
    intendedContent: ["미스트 (솔로)", "오염된 던전 (1v1)", "소규모 로밍 (2~5인)"],
    detailsJson: {
      weaponName: "전투도끼 (1H Battleaxe)",
      recommendedOffhands: ["횃불 (Torch)", "무이삭 (Muisak)", "얼굴파괴자 (Facebreaker)"],
      coreSkills: {
        Q: "찢어발기기 (Rending Spin) 또는 분쇄의 일격 (Rending Strike)",
        W: "아드레날린 증폭 (Adrenaline Boost) 또는 치명적인 도끼 투척 (Deadly Chop)",
        E: "피의 굶주림 (Blood Bandit)",
        Passive: "깊은 상처 (Deep Cuts)",
      },
      strengths: [
        "짧은 E 쿨다운과 자가 회복으로 초보~중급자도 안정적인 교전 유지 가능",
        "PvE 몹 정리 속도와 PvP 지속전을 동시에 확보",
      ],
      weaknesses: [
        "강한 퍼지(악마 두건 등)에 용병 재킷 흡혈이 지워질 수 있음",
        "극단적 원거리 카이팅 조합 상대로 추격 각을 신중히 잡아야 함",
      ],
    },
  },
  {
    id: "gk_weapon_bear_paws",
    category: "weapon",
    slug: "weapon-bear-paws",
    title: "곰발바닥 (Bear Paws) — 고기동 추격/로밍 브롤러",
    patchVersion: GAME_KNOWLEDGE_PATCH_VERSION,
    summary:
      "갈퀴 베기(E)의 긴 도약 거리와 고정 출혈 피해를 활용해 도주 대상을 추격하고 소규모 교전에서 마무리 화력을 담당하는 양손 도끼입니다.",
    tags: ["axe", "mobility", "gank", "small_scale", "brawler"],
    difficulty: "advanced",
    intendedContent: ["소규모 로밍 (2~5인)", "미스트 (솔로/듀오)", "오픈월드 추격"],
    detailsJson: {
      weaponName: "곰발바닥 (Bear Paws)",
      recommendedOffhands: [],
      coreSkills: {
        Q: "찢어발기기 (Rending Spin) 또는 분쇄의 분노 (Rending Rage)",
        W: "아드레날린 증폭 (Adrenaline Boost) 또는 전투 돌진 (Battle Rush)",
        E: "갈퀴 베기 (Razor Cut)",
        Passive: "깊은 상처 (Deep Cuts)",
      },
      strengths: [
        "우수한 기동력과 진입/이탈 능력으로 소규모 로밍 시너지가 높음",
        "고정 피해 기반 출혈로 고방어 대상에게도 꾸준한 압박 가능",
      ],
      weaknesses: [
        "E 스킬이 빗나가면 긴 쿨다운 동안 화력 및 생존 공백 발생",
        "방어 타이밍과 쿨다운 관리 숙련도가 요구됨",
      ],
    },
  },
  {
    id: "gk_gear_mercenary_jacket",
    category: "gear",
    slug: "gear-mercenary-jacket",
    title: "용병 재킷 (Mercenary Jacket) — 피의 갈증 흡혈 방어구",
    patchVersion: GAME_KNOWLEDGE_PATCH_VERSION,
    summary:
      "피의 갈증(Bloodlust)으로 타격마다 체력을 회복하여 전투도끼의 다단 히트 및 출혈과 높은 시너지를 냅니다.",
    tags: ["leather", "sustain", "brawler", "solo"],
    difficulty: "beginner",
    intendedContent: ["미스트 (솔로)", "오염된 던전 (1v1)"],
    detailsJson: {
      slot: "chest",
      keySkill: "피의 갈증 (Bloodlust)",
      counterplayWarning: "악마 두건(Fiend Cowl)이나 정화 스킬에 버프가 해제될 수 있으므로 상대 퍼지 사용 여부를 확인해야 합니다.",
    },
  },
  {
    id: "gk_gear_assassin_jacket",
    category: "gear",
    slug: "gear-assassin-jacket",
    title: "암살자 재킷 (Assassin Jacket) — 매복 기반 쿨다운 리셋",
    patchVersion: GAME_KNOWLEDGE_PATCH_VERSION,
    summary:
      "매복(Ambush) 은신으로 상대 핵심 버프를 흘리거나 곰발바닥 E 쿨다운을 안전하게 벌어주는 고숙련 가죽 갑옷입니다.",
    tags: ["leather", "stealth", "reset", "small_scale", "solo"],
    difficulty: "intermediate",
    intendedContent: ["미스트 (솔로)", "소규모 로밍 (2~5인)"],
    detailsJson: {
      slot: "chest",
      keySkill: "매복 (Ambush)",
      counterplayWarning: "광역 도트 피해나 탐지 스킬에 은신이 풀릴 수 있어 위치 선정이 중요합니다.",
    },
  },
  {
    id: "gk_gear_hunter_hood_fiend_cowl",
    category: "gear",
    slug: "gear-hunter-hood-fiend-cowl",
    title: "사냥꾼 두건 vs 악마 두건 — 반사 생존 vs 퍼지 주도권",
    patchVersion: GAME_KNOWLEDGE_PATCH_VERSION,
    summary:
      "사냥꾼 두건은 보복(Retaliate)으로 직관적인 맞딜 우위를 제공하고, 악마 두건은 퍼지(Purge)로 상대의 회복/신발 버프를 끊어 교전 주도권을 가져옵니다.",
    tags: ["head", "reflect", "purge", "counterplay"],
    difficulty: "intermediate",
    intendedContent: ["미스트 (솔로)", "소규모 로밍 (2~5인)", "오염된 던전 (1v1)"],
    detailsJson: {
      slot: "head",
      options: [
        { item: "사냥꾼 두건 (Hunter Hood)", role: "직관적 반사/피해감소 (입문 권장)" },
        { item: "악마 두건 (Fiend Cowl)", role: "상대 신발·용병재킷 퍼지 (중상급 권장)" },
      ],
    },
  },
  {
    id: "gk_content_mists_solo_small_scale",
    category: "content",
    slug: "content-mists-and-small-scale",
    title: "미스트 솔로 및 2~5인 소규모 로밍 운영 원칙",
    patchVersion: GAME_KNOWLEDGE_PATCH_VERSION,
    summary:
      "솔로 미스트에서는 자가 회복과 이탈 수단이 핵심이며, 2~5인 소규모 로밍에서는 추격·퍼지·집중 화력 호흡이 중요합니다.",
    tags: ["mists", "solo", "small_scale", "roaming"],
    difficulty: null,
    intendedContent: ["미스트 (솔로)", "소규모 로밍 (2~5인)"],
    detailsJson: {
      soloPriorities: ["지속전 회복력", "교전 이탈용 신발/망토", "1v1 맞딜 안정성"],
      smallScalePriorities: ["기동력/추격력", "상대 버프 해제(퍼지)", "길드 팀원과 포커스 타이밍"],
    },
  },
  {
    id: "gk_skill_consumables_brawler",
    category: "skill",
    slug: "consumables-brawler-baseline",
    title: "도끼 브롤러 표준 소모품 (음식·포션) 가이드",
    patchVersion: GAME_KNOWLEDGE_PATCH_VERSION,
    summary:
      "공격적 지속전에는 쇠고기 스튜(Beef Stew) 또는 구운 돼지고기(Roast Pork), 생존 변수 대응에는 치유 포션(Healing Potion) 또는 거대화 포션(Gigantify Potion)이 표준입니다.",
    tags: ["food", "potion", "sustain", "brawler"],
    difficulty: "beginner",
    intendedContent: ["미스트 (솔로)", "소규모 로밍 (2~5인)"],
    detailsJson: {
      note: "공개 킬보드에는 소모품 이력이 누락되는 경우가 많아, 실제 교전 성향에 따라 음식과 포션을 선택해야 합니다.",
      foods: ["구운 돼지고기 (Roast Pork)", "쇠고기 스튜 (Beef Stew)", "장어 스튜 (Eel Stew)"],
      potions: ["치유 포션 (Healing Potion)", "거대화 포션 (Gigantify Potion)"],
    },
  },
];
