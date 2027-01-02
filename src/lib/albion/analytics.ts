import type { NormalizedCharacterSnapshot } from "./types";

export const ANALYZER_VERSION = "rules-v1.0.0";

export type ContentModeKey = "solo" | "small_scale" | "zvz" | "gathering";

export interface LikelyContentMode {
  mode: ContentModeKey;
  labelKo: string;
  score: number;
  reasonKo: string;
}

export interface PreferredWeaponSummary {
  weaponId: string;
  weaponName: string;
  weaponLine: string;
  usageCount: number;
  usageShare: number;
  killCount: number;
  deathCount: number;
  kdRatio: number;
  avgItemPower: number | null;
}

export interface EquipmentPattern {
  patternId: string;
  labelKo: string;
  slots: {
    weapon: string;
    offhand: string | null;
    head: string | null;
    chest: string | null;
    shoes: string | null;
  };
  usageShare: number;
  styleTags: string[];
}

export interface ActivitySignals {
  windowDays: number;
  activeDays14d: number;
  totalPvpKills: number;
  deathsCount: number;
  kdRatio: number;
  avgPartySize: number | null;
  partyBandKo: string;
  guildSynergyKo: string;
}

export interface AnalysisEvidenceRef {
  signalId: string;
  fieldPath: string;
  observedValue: string;
  interpretationKo: string;
}

export interface CharacterAnalysisResult {
  analyzerVersion: string;
  sourceVersion: string;
  windowDays: number;
  primaryContentMode: ContentModeKey;
  likelyContentModes: LikelyContentMode[];
  preferredWeapons: PreferredWeaponSummary[];
  equipmentPatterns: EquipmentPattern[];
  activitySignals: ActivitySignals;
  confidence: number;
  missingDataWarnings: string[];
  evidenceRefs: AnalysisEvidenceRef[];
  summaryKo: string;
}

const MISSING_FIELD_WARNING_MAP: Record<string, string> = {
  food_potion_history:
    "데이터 부족: 음식과 포션 사용 이력은 공개 기록에서 확인할 수 없습니다.",
  weapon_spec_levels:
    "데이터 부족: 무기 전문화(스펙) 레벨은 비공개 정보이므로 실제 아이템 파워 효율은 본인 스펙에 맞춰 확인해야 합니다.",
  zvz_attendance_logs:
    "데이터 부족: 길드 ZvZ 참여 기록이 누락되어 대규모 전투 비중은 킬보드 표본으로만 추정했습니다.",
  arena_match_history:
    "데이터 부족: 아레나 경기 기록이 스냅샷에 포함되지 않았습니다.",
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function inferStyleTags(loadout: {
  weaponLine: string;
  primaryHead: string | null;
  primaryChest: string | null;
  primaryShoes: string | null;
}): string[] {
  const tags: string[] = [];
  if (loadout.weaponLine === "도끼") tags.push("출혈 브롤러");
  if (loadout.weaponLine === "검") tags.push("근접 기동전");
  if (loadout.primaryChest?.includes("용병")) tags.push("흡혈 지속전");
  if (loadout.primaryChest?.includes("암살자")) tags.push("은신 쿨다운 리셋");
  if (loadout.primaryHead?.includes("사냥꾼")) tags.push("반사 생존");
  if (loadout.primaryHead?.includes("악마")) tags.push("퍼지 주도권");
  if (loadout.primaryShoes?.includes("병사")) tags.push("추격/이탈 가속");
  if (loadout.primaryShoes?.includes("왕실")) tags.push("화력 증폭 기동");
  return tags.length > 0 ? tags : ["범용 세팅"];
}

export function analyzeCharacterSnapshot(
  snapshot: NormalizedCharacterSnapshot,
): CharacterAnalysisResult {
  const { combatSummary, loadouts, missingFields, guild, windowDays } = snapshot;

  const totalPvpKills =
    combatSummary.soloKills +
    combatSummary.smallScaleKills +
    combatSummary.zvzKills;
  const totalFame =
    combatSummary.killFame +
    combatSummary.pveFame +
    combatSummary.gatheringFame;

  const soloRatio = totalPvpKills > 0 ? combatSummary.soloKills / totalPvpKills : 0;
  const smallScaleRatio =
    totalPvpKills > 0 ? combatSummary.smallScaleKills / totalPvpKills : 0;
  const zvzRatio = totalPvpKills > 0 ? combatSummary.zvzKills / totalPvpKills : 0;
  const gatheringRatio =
    totalFame > 0 ? combatSummary.gatheringFame / totalFame : 0;

  const partySoloBoost =
    combatSummary.avgPartySize !== null && combatSummary.avgPartySize <= 2.2
      ? 0.12
      : 0;
  const partySmallScaleBoost =
    combatSummary.avgPartySize !== null &&
    combatSummary.avgPartySize >= 1.8 &&
    combatSummary.avgPartySize <= 5.5
      ? 0.12
      : 0;

  const likelyContentModes: LikelyContentMode[] = (
    [
      {
        mode: "solo",
        labelKo: "솔로 교전",
        score: round2(clamp(soloRatio * 0.85 + partySoloBoost, 0, 0.99)),
        reasonKo: `최근 ${windowDays}일 PvP 킬 ${totalPvpKills}건 중 솔로 킬이 ${combatSummary.soloKills}건(${Math.round(soloRatio * 100)}%)입니다.`,
      },
      {
        mode: "small_scale",
        labelKo: "소규모 교전 (2~7인)",
        score: round2(clamp(smallScaleRatio * 0.85 + partySmallScaleBoost, 0, 0.99)),
        reasonKo: `소규모 교전 킬이 ${combatSummary.smallScaleKills}건(${Math.round(smallScaleRatio * 100)}%)이며 평균 파티 규모는 ${combatSummary.avgPartySize ?? "미확인"}명입니다.`,
      },
      {
        mode: "zvz",
        labelKo: "8인 이상 교전",
        score: round2(clamp(zvzRatio * 0.9, 0, 0.99)),
        reasonKo: `ZvZ 킬 비중이 ${combatSummary.zvzKills}건(${Math.round(zvzRatio * 100)}%)입니다.`,
      },
      {
        mode: "gathering",
        labelKo: "채집 활동",
        score: round2(clamp(gatheringRatio * 2.5, 0, 0.99)),
        reasonKo: `전체 명성 대비 채집 명성 비중이 ${round2(gatheringRatio * 100)}%입니다.`,
      },
    ] satisfies LikelyContentMode[]
  ).sort((a, b) => b.score - a.score);

  const primaryContentMode = likelyContentModes[0]?.mode ?? "solo";

  const preferredWeapons: PreferredWeaponSummary[] = [...loadouts]
    .sort((a, b) => b.usageShare - a.usageShare)
    .map((item) => ({
      weaponId: item.weaponId,
      weaponName: item.weaponName,
      weaponLine: item.weaponLine,
      usageCount: item.usageCount,
      usageShare: round2(item.usageShare),
      killCount: item.killCount,
      deathCount: item.deathCount,
      kdRatio: round2(
        item.deathCount > 0 ? item.killCount / item.deathCount : item.killCount,
      ),
      avgItemPower: item.avgItemPower,
    }));

  const equipmentPatterns: EquipmentPattern[] = [...loadouts]
    .sort((a, b) => b.usageShare - a.usageShare)
    .slice(0, 3)
    .map((item, idx) => ({
      patternId: `pattern_${idx + 1}_${item.weaponId}`,
      labelKo: `${item.weaponName} 중심 세팅`,
      slots: {
        weapon: item.weaponName,
        offhand: item.primaryOffhand,
        head: item.primaryHead,
        chest: item.primaryChest,
        shoes: item.primaryShoes,
      },
      usageShare: round2(item.usageShare),
      styleTags: inferStyleTags(item),
    }));

  const kdRatio = round2(
    combatSummary.deathsCount > 0
      ? totalPvpKills / combatSummary.deathsCount
      : totalPvpKills,
  );

  const partyBandKo =
    combatSummary.avgPartySize === null
      ? "파티 규모 미확인"
      : combatSummary.avgPartySize <= 1.5
        ? "솔로 중심 (1인)"
        : combatSummary.avgPartySize <= 3.0
          ? "솔로·듀오·소규모 혼합 (평균 2인대)"
          : combatSummary.avgPartySize <= 7.0
            ? "소규모 로밍 (3~7인)"
            : "중·대규모 파티 (8인 이상)";

  const guildSynergyKo = guild
    ? `${guild.name}${guild.allianceTag ? ` [${guild.allianceTag}]` : ""} 소속 (${guild.roleInGuild ?? "길드원"}) — ${guild.focusSummary ?? "길드 활동 정보 제한적"}`
    : "소속 길드 정보 없음";

  const activitySignals: ActivitySignals = {
    windowDays,
    activeDays14d: combatSummary.activeDays14d,
    totalPvpKills,
    deathsCount: combatSummary.deathsCount,
    kdRatio,
    avgPartySize: combatSummary.avgPartySize,
    partyBandKo,
    guildSynergyKo,
  };

  // Missing-data warnings derived deterministically
  const missingDataWarnings: string[] = [];
  for (const field of missingFields) {
    missingDataWarnings.push(
      MISSING_FIELD_WARNING_MAP[field] ??
        `데이터 부족: ${field.includes("조회 실패") ? field : "일부 기록을 확인할 수 없습니다."}`,
    );
  }
  if (combatSummary.avgPartySize === null) {
    missingDataWarnings.push(
      "데이터 부족: 평균 파티 규모 데이터가 없어 솔로/소규모 비중 추정의 정확도가 낮아집니다.",
    );
  }
  if (totalPvpKills < 10) {
    missingDataWarnings.push(
      `표본 부족: 최근 ${windowDays}일 관측된 PvP 킬 표본이 ${totalPvpKills}건으로 적어 플레이스타일 추정의 불확실성이 높습니다.`,
    );
  }
  if (snapshot.freshnessState === "stale") {
    missingDataWarnings.push(
      "신선도 주의: 스냅샷 갱신 시점이 오래되어 최근 장비 변경이 반영되지 않았을 수 있습니다.",
    );
  }

  // Deterministic confidence score (0.25 .. 0.95)
  let confidence = 0.88;
  if (totalPvpKills < 25) confidence -= 0.08;
  if (totalPvpKills < 10) confidence -= 0.18;
  if (combatSummary.activeDays14d < 5) confidence -= 0.08;
  if (snapshot.freshnessState === "partial") confidence -= 0.07;
  if (snapshot.freshnessState === "stale") confidence -= 0.16;
  confidence -= Math.min(0.24, missingFields.length * 0.03);
  confidence = round2(clamp(confidence, 0.25, 0.95));

  // Explicit evidence references back to source snapshot fields
  const evidenceRefs: AnalysisEvidenceRef[] = [
    {
      signalId: "sig_solo_small_scale_mix",
      fieldPath:
        "snapshot.combatSummary.{soloKills,smallScaleKills,zvzKills,avgPartySize}",
      observedValue: `솔로 ${combatSummary.soloKills}킬 / 소규모 ${combatSummary.smallScaleKills}킬 / ZvZ ${combatSummary.zvzKills}킬 / 평균 파티 ${combatSummary.avgPartySize === null ? "미확인" : combatSummary.avgPartySize + "명"}`,
      interpretationKo: `최근 ${windowDays}일 공개 킬 표본에서 솔로 ${Math.round(soloRatio*100)}%, 소규모 ${Math.round(smallScaleRatio*100)}%, 8인 이상 ${Math.round(zvzRatio*100)}%입니다.`,
    },
    {
      signalId: "sig_active_cadence",
      fieldPath: "snapshot.combatSummary.{activeDays14d,deathsCount}",
      observedValue: `최근 ${windowDays}일 중 ${combatSummary.activeDays14d}일 활동, PvP K/D ${kdRatio} (${totalPvpKills}킬 / ${combatSummary.deathsCount}데스)`,
      interpretationKo: "활동일은 공개 킬 또는 데스가 관측된 한국 날짜 기준입니다.",
    },
  ];

  const topWeapon = preferredWeapons[0];
  if (topWeapon) {
    evidenceRefs.push({
      signalId: "sig_primary_weapon_preference",
      fieldPath: "snapshot.loadouts[0].{weaponName,usageShare,avgItemPower}",
      observedValue: `${topWeapon.weaponName} 점유율 ${Math.round(topWeapon.usageShare * 100)}% (평균 IP ${topWeapon.avgItemPower ?? "미확인"})`,
      interpretationKo: `가장 자주 관측된 무기는 ${topWeapon.weaponName}입니다.`,
    });
  }

  const secondWeapon = preferredWeapons[1];
  if (secondWeapon) {
    evidenceRefs.push({
      signalId: "sig_secondary_weapon_preference",
      fieldPath: "snapshot.loadouts[1].{weaponName,usageShare,avgItemPower}",
      observedValue: `${secondWeapon.weaponName} 점유율 ${Math.round(secondWeapon.usageShare * 100)}% (평균 IP ${secondWeapon.avgItemPower ?? "미확인"})`,
      interpretationKo: `두 번째로 자주 관측된 무기는 ${secondWeapon.weaponName}입니다.`,
    });
  }

  if (guild) {
    evidenceRefs.push({
      signalId: "sig_guild_context",
      fieldPath: "snapshot.guild.{name,allianceTag,roleInGuild,focusSummary}",
      observedValue: `${guild.name} (${guild.roleInGuild ?? "길드원"}) — ${guild.focusSummary ?? "정보 없음"}`,
      interpretationKo: guild.focusSummary ?? "공개 기록만으로 길드의 주력 활동을 판단할 수 없습니다.",
    });
  }

  if (missingFields.length > 0) {
    evidenceRefs.push({
      signalId: "sig_missing_fields",
      fieldPath: "snapshot.missingFields",
      observedValue: missingFields.map(field => ({
        food_potion_history: "음식·포션 사용 내역",
        weapon_spec_levels: "무기 전문화 레벨",
        zvz_attendance_logs: "길드 대규모 전투 참여 기록",
        arena_match_history: "아레나 전적",
      }[field] ?? (field.includes("조회 실패") ? field : "기타 비공개 기록"))).join(", "),
      interpretationKo:
        "소모품·전문 스펙 등 비공개/누락 항목으로 인해 분석 신뢰도를 보수적으로 조정했습니다.",
    });
  }

  const primaryLabel = likelyContentModes[0]?.labelKo ?? "솔로";
  const topWeaponLabel = topWeapon?.weaponName ?? "주력 무기 미확인";
  const summaryKo = totalPvpKills < 3
    ? "공개 킬 표본이 적어 교전 성향을 판단하기 어렵습니다."
    : `최근 ${windowDays}일 공개 표본에서 ${primaryLabel} 지표가 가장 높습니다. ${topWeaponLabel} · ${equipmentPatterns[0]?.styleTags.join(" · ") ?? "장비 정보 부족"}`;

  return {
    analyzerVersion: ANALYZER_VERSION,
    sourceVersion: snapshot.sourceVersion,
    windowDays,
    primaryContentMode,
    likelyContentModes,
    preferredWeapons,
    equipmentPatterns,
    activitySignals,
    confidence,
    missingDataWarnings,
    evidenceRefs,
    summaryKo,
  };
}
