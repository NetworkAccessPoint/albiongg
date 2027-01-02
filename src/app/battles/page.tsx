import Link from "next/link";
import { BattleAnalyticsBoard } from "@/components/battle-analytics-board";
import { BattleListTable } from "@/components/battle-list-table";
import { Bookmark } from "@/components/bookmarks";
import { z } from "zod";
import { CompareGuilds } from "@/components/compare-guilds";
import { buildBattleAnalytics } from "@/lib/albion/battle-analytics";
import { battleFeed } from "@/lib/albion/comparison";
import {
  battleCacheTtl,
  battleSummary,
  battleEvents,
  observedTeams,
  regions,
  uniqueEvents,
  type KillEvent,
  type Roster,
} from "@/lib/albion/gameinfo";
import {
  getRecentTopBattles,
  searchGuildRecentBattles,
} from "@/lib/albion/live-battles";
import { getDbCache, setDbCache } from "@/lib/db-cache";

export const dynamic = "force-dynamic";

const params = z.object({
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  id: z.string().trim().max(80).optional(),
  ids: z.string().trim().max(120).optional(),
  guild: z.string().trim().max(64).optional(),
  range: z.enum(["day", "week"]).default("day"),
  sort: z.enum(["totalfame", "recent"]).default("totalfame"),
  minPlayers: z.coerce.number().int().min(0).max(500).default(10),
});

function parseBattleIds(raw?: string): number[] {
  if (!raw) return [];
  const nums = raw
    .split(/[,\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isSafeInteger(n) && n > 0);
  return [...new Set(nums)].slice(0, 5);
}

export default async function Battles({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const sp = await searchParams;
  const parsed = params.safeParse({
    region: sp.region,
    id: typeof sp.id === "string" && sp.id.trim() !== "" ? sp.id : undefined,
    ids: typeof sp.ids === "string" && sp.ids.trim() !== "" ? sp.ids : undefined,
    guild: typeof sp.guild === "string" ? sp.guild : undefined,
    range: sp.range,
    sort: sp.sort,
    minPlayers: sp.minPlayers,
  });

  const { region, id, ids, guild, range, sort, minPlayers } = parsed.success
    ? parsed.data
    : {
        region: "asia" as const,
        id: undefined,
        ids: undefined,
        guild: undefined,
        range: "day" as const,
        sort: "totalfame" as const,
        minPlayers: 10,
      };

  const targetIds = parseBattleIds(ids ?? id);
  const hasBattleSelection = targetIds.length > 0;
  const isMulti = targetIds.length > 1;

  type CachedBattle = {
    summary: Awaited<ReturnType<typeof battleSummary>>;
    events: KillEvent[];
  };

  async function loadBattleWithDbCache(
    r: "asia" | "europe" | "americas",
    battleId: number,
  ): Promise<CachedBattle | null> {
    const cacheKey = `battle:${r}:${battleId}:v4`;
    const hit = await getDbCache<CachedBattle>(cacheKey);
    if (hit?.payload?.summary) return hit.payload;

    const fetchedSummary = await battleSummary(r, battleId).catch(() => null);
    if (!fetchedSummary) return null;
    const fetchedEvents = await battleEvents(
      r,
      fetchedSummary.id,
      fetchedSummary.totalKills,
    );
    const bundle: CachedBattle = {
      summary: fetchedSummary,
      events: fetchedEvents,
    };
    await setDbCache(
      cacheKey,
      "battle",
      bundle,
      battleCacheTtl(
        fetchedEvents.length,
        fetchedSummary.totalKills,
        fetchedSummary.startTime,
      ),
    );
    return bundle;
  }

  const [bundles, guildResult, topBattles] = await Promise.all([
    hasBattleSelection
      ? Promise.all(targetIds.map((bid) => loadBattleWithDbCache(region, bid)))
      : Promise.resolve([]),
    !hasBattleSelection && guild
      ? searchGuildRecentBattles(region, guild).catch(() => ({
          guild: null,
          battles: [],
        }))
      : Promise.resolve(null),
    !hasBattleSelection && !guild
      ? getRecentTopBattles(region, 20, { range, sort, minPlayers }).catch(
          () => [],
        )
      : Promise.resolve([]),
  ]);

  const validBundles = bundles.filter((b): b is CachedBattle => b !== null);

  // Merge summaries & events for single or multi-battle
  let mergedSummary: {
    id: number;
    ids: number[];
    startTime: string;
    totalKills: number;
    roster: Roster;
  } | null = null;
  let mergedEvents: KillEvent[] = [];

  if (validBundles.length > 0) {
    const rosterMap = new Map<string, Roster[number]>();
    let earliestStart = validBundles[0].summary.startTime;
    let totalKills = 0;

    for (const b of validBundles) {
      if (Date.parse(b.summary.startTime) < Date.parse(earliestStart)) {
        earliestStart = b.summary.startTime;
      }
      totalKills += b.summary.totalKills;
      for (const r of b.summary.roster) {
        const prev = rosterMap.get(r.id);
        if (!prev) {
          rosterMap.set(r.id, { ...r });
        } else {
          prev.kills += r.kills;
          prev.deaths += r.deaths;
        }
      }
    }

    mergedSummary = {
      id: validBundles[0].summary.id,
      ids: validBundles.map((b) => b.summary.id),
      startTime: earliestStart,
      totalKills,
      roster: [...rosterMap.values()],
    };
    mergedEvents = uniqueEvents(validBundles.flatMap((b) => b.events));
  }

  const teams = observedTeams(mergedEvents, mergedSummary?.roster);
  const analytics = mergedSummary
    ? buildBattleAnalytics(mergedEvents, mergedSummary.roster)
    : null;

  const filterHref = (overrides: Record<string, string | number>) => {
    const p = new URLSearchParams({
      region,
      range,
      sort,
      minPlayers: String(minPlayers),
      ...Object.fromEntries(
        Object.entries(overrides).map(([k, v]) => [k, String(v)]),
      ),
    });
    return `/battles?${p.toString()}`;
  };

  return (
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <p className="text-xs tracking-[.25em] text-amberforge-400">
          ALBION · GUILD BATTLE BOARD
        </p>
        <h1 className="my-3 text-3xl font-bold">길드 전투 분석</h1>
        <p className="mb-6 text-sm text-slate-200">
          진영 대결(A vs B), 전투 리플레이, 풀 6슬롯 장비·딜/힐 게이지,
          상세 킬보드, 멀티 배틀 합산까지 한눈에 분석하세요.
        </p>

        <div className="grid max-w-4xl gap-3 md:grid-cols-2">
          <form
            key={`guild-${region}-${guild ?? ""}`}
            action="/battles"
            className="search-bar flex flex-wrap gap-2 p-2"
          >
            <select
              aria-label="서버"
              name="region"
              defaultValue={region}
              className="rounded-lg bg-obsidian-950 p-2.5 text-xs"
            >
              {Object.entries(regions).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
            <input
              required
              aria-label="길드 이름"
              name="guild"
              maxLength={64}
              defaultValue={guild}
              placeholder="길드 이름으로 최근 전투 검색"
              className="min-w-32 flex-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs"
            />
            <button className="btn-forge px-4 py-2 text-xs font-bold text-obsidian-950">
              길드 검색
            </button>
          </form>

          <form
            key={`id-${region}-${ids ?? id ?? ""}`}
            action="/battles"
            className="search-bar flex flex-wrap gap-2 p-2"
          >
            <select
              aria-label="서버"
              name="region"
              defaultValue={region}
              className="rounded-lg bg-obsidian-950 p-2.5 text-xs"
            >
              {Object.entries(regions).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
            <input
              required
              aria-label="전투 ID"
              name="ids"
              maxLength={80}
              defaultValue={ids ?? id}
              placeholder="전투 ID (쉼표로 여러 개 합산 가능)"
              className="min-w-28 flex-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs"
            />
            <button className="btn-forge px-4 py-2 text-xs font-bold text-obsidian-950">
              전투 조회
            </button>
          </form>
        </div>
      </section>

      {/* Filter Bar when browsing battles */}
      {!hasBattleSelection && !guild && (
        <div className="panel-surface flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["asia", "아시아"],
                ["europe", "유럽"],
                ["americas", "아메리카"],
              ] as const
            ).map(([r, label]) => (
              <Link
                key={r}
                href={filterHref({ region: r })}
                className={`rounded-lg border px-3 py-1.5 font-semibold ${
                  region === r
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { r: "day", label: "24시간" },
              { r: "week", label: "7일" },
            ].map((item) => (
              <Link
                key={item.r}
                href={filterHref({ range: item.r })}
                className={`rounded-md px-2.5 py-1.5 font-semibold ${
                  range === item.r
                    ? "bg-amberforge-500 text-obsidian-950"
                    : "bg-obsidian-900 text-slate-300"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <span className="mx-1 text-slate-600">|</span>
            {[
              { s: "totalfame", label: "명성순" },
              { s: "recent", label: "최신순" },
            ].map((item) => (
              <Link
                key={item.s}
                href={filterHref({ sort: item.s })}
                className={`rounded-md px-2.5 py-1.5 font-semibold ${
                  sort === item.s
                    ? "bg-amberforge-500 text-obsidian-950"
                    : "bg-obsidian-900 text-slate-300"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <span className="mx-1 text-slate-600">|</span>
            {[0, 10, 20, 50, 100].map((mp) => (
              <Link
                key={mp}
                href={filterHref({ minPlayers: mp })}
                className={`rounded-md px-2.5 py-1.5 font-semibold ${
                  minPlayers === mp
                    ? "border border-sky-400/50 bg-sky-500/25 text-sky-300"
                    : "bg-obsidian-900 text-slate-400"
                }`}
              >
                {mp === 0 ? "전체 인원" : `${mp}명+`}
              </Link>
            ))}
          </div>
        </div>
      )}

      {!parsed.success ? (
        <p role="alert">서버와 숫자로 된 전투 ID를 확인하세요.</p>
      ) : hasBattleSelection && !mergedSummary ? (
        <p role="alert">
          전투 #{targetIds.join(", #")}을 불러오지 못했습니다. 서버와 전투 ID를
          확인하거나 잠시 후 다시 시도하세요.
        </p>
      ) : null}

      {guildResult && !guildResult.guild && (
        <p className="panel-surface p-5 text-sm text-slate-300">
          {regions[region]} 서버에서 &lsquo;{guild}&rsquo; 길드를 찾지
          못했습니다.
        </p>
      )}

      {guildResult?.guild && (
        <BattleListTable
          title={`${regions[region]} · ${guildResult.guild.name} 최근 전투 (${guildResult.battles.length}건)`}
          items={guildResult.battles}
        />
      )}

      {!hasBattleSelection && !guild && (
        <BattleListTable
          title={`${regions[region]} 서버 ${range === "week" ? "최근 7일" : "최근 24시간"} 전투 (${minPlayers > 0 ? `${minPlayers}명+ · ` : ""}${sort === "recent" ? "최신순" : "명성순"})`}
          items={topBattles}
        />
      )}

      {mergedSummary && analytics && (
        <section className="panel-surface space-y-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-slate-50">
                {regions[region]} ·{" "}
                {isMulti
                  ? `멀티 배틀 통합 리포트 (${mergedSummary.ids.length}건: #${mergedSummary.ids.join(", #")})`
                  : `전투 #${mergedSummary.id}`}
              </h2>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                {new Date(mergedSummary.startTime).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}{" "}
                KST · 참가{" "}
                <strong className="text-sky-300">
                  {mergedSummary.roster.length}명
                </strong>{" "}
                ·{" "}
                <strong className="text-crimson-400">
                  {mergedSummary.totalKills}킬
                </strong>{" "}
                (분석 이벤트 {analytics.totalEventsParsed}건) · 길드{" "}
                {analytics.guilds.length}개 · 연합 {analytics.alliances.length}개
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/battles?region=${region}`}
                className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-300 hover:border-amberforge-400"
              >
                ← 전투 목록
              </Link>
              {!isMulti && (
                <Bookmark region={region} battle={mergedSummary.id} />
              )}
            </div>
          </div>

          <BattleAnalyticsBoard
            region={region}
            analytics={
              mergedSummary.ids.length === 1
                ? analytics
                : { ...analytics, replay: [] }
            }
            single={
              mergedSummary.ids.length === 1
                ? {
                    battleId: mergedSummary.id,
                    totalKills: mergedSummary.totalKills,
                  }
                : null
            }
          />

          <div className="border-t border-obsidian-800 pt-6">
            <h3 className="mb-4 text-base font-extrabold text-slate-100">
              길드 1:1 맞대결 · 교전 로그
            </h3>
            <CompareGuilds
              key={region + mergedSummary.ids.join(",")}
              region={region}
              teams={teams}
              feed={battleFeed(teams, mergedEvents)}
              expected={mergedSummary.totalKills}
            />
          </div>
        </section>
      )}
    </div>
  );
}
