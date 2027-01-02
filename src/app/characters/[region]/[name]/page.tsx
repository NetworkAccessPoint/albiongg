import { CombatTrend } from "@/components/combat-trend";
import { Bookmark } from "@/components/bookmarks";
import { BattleLog } from "@/components/battle-log";
import { CharacterAiReport } from "@/components/character-ai-report";
import { guild, player } from "@/lib/albion/battles";
import { ItemIcon } from "@/components/item-icon";
import type { ItemSlot } from "@/lib/albion/item-glyph";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Clock,
  FileSpreadsheet,
  Shield,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import type { AiCharacterReport } from "@/app/api/characters/ai-analyze/route";
import { syncAndGetCharacterProfile, ProfileUnavailable, profileFailure } from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { getDbCache } from "@/lib/db-cache";

export const dynamic = "force-dynamic";

const VALID_REGIONS = new Set(["americas", "europe", "asia"]);

const REGION_LABEL: Record<string, string> = {
  asia: "아시아",
  americas: "아메리카",
  europe: "유럽",
};

const FRESHNESS_BADGE: Record<string, { label: string; className: string }> = {
  fresh: { label: "최신 데이터", className: "badge-jade" },
  partial: { label: "일부 데이터 제한", className: "badge-amber" },
  stale: { label: "갱신 필요", className: "badge-warn" },
  unknown: { label: "상태 미확인", className: "badge-slate" },
};

const EVIDENCE_LABEL: Record<string, string> = {
  sig_solo_small_scale_mix: "전투 규모별 킬 비중",
  sig_active_cadence: "활동일과 킬·데스",
  sig_primary_weapon_preference: "가장 많이 사용한 무기",
  sig_secondary_weapon_preference: "두 번째로 많이 사용한 무기",
  sig_guild_context: "길드 정보",
  sig_missing_fields: "확인할 수 없는 기록",
};

const SOURCE_LABEL: Record<string, string> = {
  "albion-gameinfo-api": "알비온 공식 API",
  "fixture-albion-provider": "예시 캐릭터",
};

function formatFame(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

export default async function CharacterProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ region: string; name: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const { region, name } = await params;
  const { source } = await searchParams;
  if (!VALID_REGIONS.has(region)) {
    notFound();
  }

  const decodedName = name;
  const allowLive = source !== "fixture";
  const profile = await syncAndGetCharacterProfile(
    region as AlbionRegion,
    decodedName,
    { allowLive },
  ).catch(profileFailure);
  if (profile instanceof ProfileUnavailable) {
    return <section role="alert" className="panel-surface space-y-3 p-5">
      <h1 className="font-bold">캐릭터 조회 지연</h1>
      <p>{profile.message}</p>
      <a className="inline-block py-2 text-amberforge-300 underline" href={"/characters/" + region + "/" + encodeURIComponent(name)}>다시 조회</a>
    </section>;
  }
  if (!profile) {
    notFound();
  }

  const { character, snapshot, analysis, recentBuildSheets } = profile;
  const cachedAi = !character.isFixture
    ? await getDbCache<{ report: AiCharacterReport; model: string }>(
        `playstyle:v1:${character.region}:${character.name.toLowerCase()}`,
      )
    : null;
  const freshness = FRESHNESS_BADGE[snapshot.freshnessState] ?? {
    label: snapshot.freshnessState,
    className: "badge-slate",
  };


  return (
    <div className="space-y-6">
      {/* Fictional Fixture Banner */}
      {character.isFixture && character.fixtureNotice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amberforge-500/40 bg-amberforge-500/10 px-4 py-3 text-xs text-amberforge-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{character.fixtureNotice}</span>
        </div>
      )}

      {/* Character Header */}
      <section className="panel-surface p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-50 sm:text-3xl">
                {character.name}
              </h1>
              <span className="badge-slate">
                {REGION_LABEL[character.region] ?? character.region}
              </span>
              <Bookmark region={character.region} name={character.name} profile={character.isFixture} />
              <span className={freshness.className}>{freshness.label}</span>
              <span className="badge-amber">
                최근 {analysis.windowDays}일 기준 · 분석 신뢰도{" "}
                {analysis.confidence.toFixed(2)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                {character.guild ? (
                  <span>
                    길드:{" "}
                    <strong className="text-slate-200">
                      {character.guild.name}
                    </strong>
                    {character.guild.allianceTag
                      ? ` [${character.guild.allianceTag}]`
                      : ""}
                    {character.guildRole ? ` · ${character.guildRole}` : ""}
                  </span>
                ) : (
                  <span>소속 길드 없음</span>
                )}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-slate-500" />
                출처:{" "}
                <span>
                  {SOURCE_LABEL[snapshot.source] ?? snapshot.source}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                최종 갱신:{" "}
                {new Date(snapshot.fetchedAt).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}
              </span>
            </div>
          </div>

          <Link
            href="#analysis"
            data-testid="open-analysis"
            className="btn-forge shrink-0 whitespace-nowrap px-5 py-3 text-sm"
          >
            <Sparkles className="h-4 w-4" />
            <span>플레이 성향 분석</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {character.guild?.focusSummary && (
          <div className="mt-4 rounded-lg border border-obsidian-800 bg-obsidian-950/60 px-4 py-2.5 text-xs text-slate-300">
            <span className="font-semibold text-slate-200">길드 활동 성향:</span>{" "}
            {character.guild.focusSummary}
            {character.guild.memberCount
              ? ` (인원 약 ${character.guild.memberCount}명)`
              : ""}
          </div>
        )}
      </section>

      {!character.isFixture && <p className="text-xs text-slate-400">
        최근 30일 이내 공개 킬·데스와 월간 주요 교전을 중복 없이 집계합니다. API 조회 한도로 일부 기록이 빠질 수 있습니다.
      </p>}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">
            최근 {analysis.windowDays}일 PvP 킬 / 데스 표본
          </p>
          <p className="stat-figure mt-1.5 text-2xl font-bold">
            {analysis.activitySignals.totalPvpKills}킬{" "}
            <span className="text-base font-normal text-slate-400">
              / {analysis.activitySignals.deathsCount}데스
            </span>
          </p>
          <p className="mt-1 text-xs text-amberforge-400">
            K/D {analysis.activitySignals.kdRatio.toFixed(2)} · 활동{" "}
            {analysis.activitySignals.activeDays14d}일
          </p>
        </div>

        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">교전 규모 분포</p>
          <p className="stat-figure mt-1.5 text-lg font-bold">
            솔로 {snapshot.combatSummary.soloKills} · 소규모{" "}
            {snapshot.combatSummary.smallScaleKills} · ZvZ{" "}
            {snapshot.combatSummary.zvzKills}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            평균 파티 {snapshot.combatSummary.avgPartySize === null ? "미확인" : snapshot.combatSummary.avgPartySize + "명"} (
            {analysis.activitySignals.partyBandKo})
          </p>
        </div>

        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">킬 명성 / 데스 명성</p>
          <p className="stat-figure mt-1.5 text-2xl font-bold">
            {formatFame(snapshot.combatSummary.killFame)}{" "}
            <span className="text-base font-normal text-slate-400">
              / {formatFame(snapshot.combatSummary.deathFame)}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-400">누적 명성 기준</p>
        </div>

        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">PvE / 채집 명성</p>
          <p className="stat-figure mt-1.5 text-2xl font-bold">
            {formatFame(snapshot.combatSummary.pveFame)}{" "}
            <span className="text-base font-normal text-slate-400">
              / {formatFame(snapshot.combatSummary.gatheringFame)}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {snapshot.combatSummary.pveFame === 0 &&
            snapshot.combatSummary.gatheringFame === 0
              ? "공개 킬보드 API 미제공 항목"
              : "누적 PvE 및 채집 기록"}
          </p>
        </div>
      </section>

      {character.isFixture && character.guild?.name === guild && character.name === player && <BattleLog />}
      <div id="analysis" className="scroll-mt-20">
        {snapshot.trend && <section className="panel-surface mb-4 space-y-3 p-4">
          <h2 className="font-bold text-amberforge-200">전적 비교 · 7일과 30일</h2>
          <CombatTrend daily={snapshot.trend.daily} fetchedAt={snapshot.fetchedAt} />
          {snapshot.missingFields.some(field => field.endsWith("기록 조회 실패")) && (
            <p className="text-xs text-amberforge-300" role="alert">
              {snapshot.missingFields.filter(field => field.endsWith("기록 조회 실패")).join(" · ")} · 해당 수치는 일부 또는 전부 누락되었습니다.
            </p>
          )}
          <p className="text-xs text-slate-400">최근 킬·데스 각 최대 51건과 월간 주요 교전의 공개 표본입니다. 빈 구간은 조회된 기록이 없다는 뜻입니다. 30일에는 최근 7일이 포함되며, 무기 미상 기록은 전체에만 집계합니다.</p>
          <table className="w-full table-fixed text-right text-xs tabular-nums sm:text-sm">
            <thead><tr className="text-slate-400"><th className="w-2/5 text-left">무기</th><th>7일 킬 / 데스</th><th>30일 킬 / 데스</th></tr></thead>
            <tbody>{[{ name: "전체", ...snapshot.trend }, ...snapshot.trend.weapons].map((w,i) =>
              <tr key={i} className="border-t border-obsidian-800 first:text-amberforge-300">
                <th className="break-words py-2 text-left">{w.name}</th>
                <td>{w.week.kills} / {w.week.deaths}</td><td>{w.month.kills} / {w.month.deaths}</td>
              </tr>)}</tbody>
          </table>
        </section>}
        <CharacterAiReport
          region={character.region}
          name={character.name}
          sampledEvents={Number(
            (snapshot.rawPayload as Record<string, unknown> | undefined)
              ?.sampledEvents ?? 0,
          )}
          fameRatio={
            typeof (snapshot.rawPayload as Record<string, unknown> | undefined)
              ?.fameRatio === "number"
              ? ((snapshot.rawPayload as Record<string, unknown>)
                  .fameRatio as number)
              : null
          }
          lifetime={
            ((snapshot.rawPayload as Record<string, unknown> | undefined)
              ?.lifetime as Record<string, number>) ?? {}
          }
          topKilledWeapons={
            ((snapshot.rawPayload as Record<string, unknown> | undefined)
              ?.topKilledWeapons as Array<{ weapon: string; count: number }>) ??
            []
          }
          topDiedToWeapons={
            ((snapshot.rawPayload as Record<string, unknown> | undefined)
              ?.topDiedToWeapons as Array<{ weapon: string; count: number }>) ??
            []
          }
          initialGeneratedAt={cachedAi?.updatedAt.toISOString() ?? null}
          initialReport={cachedAi?.payload.report ?? null}
          initialModel={cachedAi?.payload.model ?? null}
          fixture={character.isFixture}
        />
      </div>
      {/* Deterministic Playstyle Analysis + Missing Data Warnings */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="panel-surface space-y-4 p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-100">
              플레이스타일 분석
            </h2>
            <span className="badge-slate font-mono text-[11px]">
              공개 전적 기준
            </span>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">
            {analysis.summaryKo}
          </p>

          <div className="space-y-3">
            {analysis.likelyContentModes.map((mode) => (
              <div key={mode.mode} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    {mode.labelKo}
                  </span>
                  <span className="font-mono text-amberforge-400">
                    {Math.round(mode.score * 100)}%
                  </span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${Math.max(4, Math.round(mode.score * 100))}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400">{mode.reasonKo}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Missing Data Warnings */}
        <div
          className="rounded-xl border border-amberforge-500/35 bg-amberforge-500/5 p-5"
          data-testid="missing-data-warnings"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-amberforge-400">
            <AlertTriangle className="h-4 w-4" />
            <span>데이터 부족 경고 ({analysis.missingDataWarnings.length})</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            공개 기록에서 확인할 수 없는 항목은 분석 신뢰도에 반영합니다.
          </p>
          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-200">
            {analysis.missingDataWarnings.map((warning, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-amberforge-500/20 bg-obsidian-950/60 p-2.5"
              >
                {warning}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Weapon & Equipment Usage */}
      <section className="panel-surface space-y-4 p-5">
        <div className="flex items-center gap-2">
          <Swords className="h-5 w-5 text-amberforge-400" />
          <h2 className="text-base font-bold text-slate-100">
            무기 및 장비 운용 패턴
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {analysis.equipmentPatterns.map((pattern) => {
            const weaponStat = analysis.preferredWeapons.find(
              (w) => w.weaponName === pattern.slots.weapon,
            );
            return (
              <div
                key={pattern.patternId}
                className="rounded-xl border border-obsidian-700/80 bg-obsidian-950/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <ItemIcon
                      slot="weapon"
                      itemName={pattern.slots.weapon}
                      size="lg"
                    />
                    <h3 className="text-sm font-bold text-slate-100">
                      {pattern.slots.weapon}
                    </h3>
                  </div>
                  <span className="badge-amber shrink-0">
                    점유율 {Math.round(pattern.usageShare * 100)}%
                  </span>
                </div>

                {weaponStat && (
                  <p className="mt-1 text-xs text-slate-400">
                    {weaponStat.usageCount}회 관측 · {weaponStat.killCount}킬 /{" "}
                    {weaponStat.deathCount}데스 · 평균 IP{" "}
                    {weaponStat.avgItemPower ?? "미확인"}
                  </p>
                )}

                <dl className="mt-3 space-y-1.5 text-xs text-slate-300">
                  {(
                    [
                      ["offhand", "보조", pattern.slots.offhand, "없음 (양손)"],
                      ["head", "머리", pattern.slots.head, "미확인"],
                      ["chest", "갑옷", pattern.slots.chest, "미확인"],
                      ["shoes", "신발", pattern.slots.shoes, "미확인"],
                    ] satisfies Array<[ItemSlot, string, string | null, string]>
                  ).map(([slot, label, itemName, emptyLabel]) => (
                    <div key={slot} className="flex items-center gap-2">
                      <ItemIcon slot={slot} itemName={itemName} size="sm" />
                      <dt className="text-slate-500">{label}:</dt>
                      <dd>{itemName ?? emptyLabel}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {pattern.styleTags.map((tag) => (
                    <span key={tag} className="badge-slate text-[11px]">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Evidence References */}
      <details className="panel-surface space-y-3 p-5" data-testid="analysis-evidence">
        <summary className="flex cursor-pointer items-center gap-2">
          <BookOpen className="h-5 w-5 text-amberforge-400" />
          <h2 className="text-base font-bold text-slate-100">
            분석 근거 펼치기 / 접기
          </h2>
        </summary>

        <ul className="grid gap-3 md:grid-cols-2">
          {analysis.evidenceRefs.map((ref) => (
            <li
              key={ref.signalId}
              className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/70 p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <strong className="text-amberforge-400">
                  {EVIDENCE_LABEL[ref.signalId] ?? "분석 근거"}
                </strong>
              </div>
              <p className="mt-1.5 font-medium text-slate-200">
                {ref.observedValue}
              </p>
              <p className="mt-1 text-slate-400">{ref.interpretationKo}</p>
            </li>
          ))}
        </ul>
      </details>

      {/* Saved Build Sheets */}
      {recentBuildSheets.length > 0 && (
        <section className="panel-surface space-y-3 p-5">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-amberforge-400" />
            <h2 className="text-base font-bold text-slate-100">
              저장된 빌드 시트 ({recentBuildSheets.length})
            </h2>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {recentBuildSheets.map((sheet) => (
              <Link
                key={sheet.id}
                href={`/build-sheets/${sheet.id}`}
                className="flex items-center justify-between rounded-lg border border-obsidian-700 bg-obsidian-950/70 px-4 py-3 text-xs transition hover:border-amberforge-500/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-amberforge-400">
                      v{sheet.version}
                    </span>
                    <span className="font-semibold text-slate-100">
                      {sheet.title}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-400">
                    {sheet.status === "active" ? "사용 중" : "이전 버전"} · 신뢰도 {sheet.confidence.toFixed(2)}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
