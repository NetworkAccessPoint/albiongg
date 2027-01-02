import Link from "next/link";
import { BattlePagination } from "@/components/battle-pagination";
import { BattleAnalyticsBoard } from "@/components/battle-analytics-board";
import { BattleListTable } from "@/components/battle-list-table";
import { RememberGuild } from "@/components/recent-searches";
import { Bookmark } from "@/components/bookmarks";
import { z } from "zod";
import { CompareGuilds } from "@/components/compare-guilds";
import { buildBattleAnalytics } from "@/lib/albion/battle-analytics";
import { battleFeed } from "@/lib/albion/comparison";
import {
  battleSummary,
  battleEvents,
  observedTeams,
  regions,
  uniqueEvents,
  type KillEvent,
  type Roster,
} from "@/lib/albion/gameinfo";
import {
  getBattlePage,
  guildKey,
  battlePageSize,
} from "@/lib/albion/live-battles";
import { getDbCache, setDbCache } from "@/lib/db-cache";

export const metadata = {
  title: "길드 전투 분석 · 상대 전적 · AlbionGG",
  description: "알비온 온라인 서버별 최근 7일 전투와 길드별 참전 기록, 상대 길드와의 교전 내역을 확인하세요.",
  alternates: { canonical: "/battles" },
};

export const dynamic = "force-dynamic";

const params = z.object({
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  id: z.string().trim().max(80).optional(),
  ids: z.string().trim().max(120).optional(),
  guild: z.string().trim().max(64).optional(),
  range: z.enum(["day", "week"]).default("week"),
  sort: z.enum(["totalfame", "recent"]).default("recent"),
  minPlayers: z.coerce.number().int().min(0).max(500).default(0),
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
    ids:
      typeof sp.ids === "string" && sp.ids.trim() !== "" ? sp.ids : undefined,
    guild: typeof sp.guild === "string" ? sp.guild.trim() || undefined : undefined,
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
        range: "week" as const,
        sort: "recent" as const,
        minPlayers: 0,
      };

  const page = z.coerce.number().int().positive().safe().catch(1).parse(sp.page);
  const asOf = z.coerce.number().int().positive().safe().catch(0).parse(sp.asOf);
  const targetIds = parseBattleIds(ids ?? id);
  const invalidIds = Boolean(ids ?? id) && (!targetIds.length ||
    (ids ?? id ?? "").trim().split(/[,\s]+/).some(n => !/^\d+$/.test(n) || !Number.isSafeInteger(+n) || +n < 1) ||
    new Set((ids ?? id ?? "").trim().split(/[,\s]+/)).size > 5);
  const hasBattleSelection = targetIds.length > 0 && !invalidIds;
  const isMulti = targetIds.length > 1;

  type CachedBattle = {
    summary: Awaited<ReturnType<typeof battleSummary>>;
    events: KillEvent[];
  };

  const notFoundIds = new Set<number>();
  async function loadBattleWithDbCache(
    r: "asia" | "europe" | "americas",
    battleId: number,
  ): Promise<CachedBattle | null> {
    const cacheKey = `battle:${r}:${battleId}:v3`;
    const hit = await getDbCache<CachedBattle>(cacheKey);
    if (hit?.payload?.summary && (hit.payload.events.length >= hit.payload.summary.totalKills ||
      Date.now() - hit.updatedAt.getTime() < 60000)) return hit.payload;

    const fetchedSummary = await battleSummary(r, battleId).catch(err => {
      if (err?.message === "Gameinfo HTTP 404") notFoundIds.add(battleId);
      return null;
    });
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
    if (hit?.payload?.events) {
      bundle.events = uniqueEvents([...hit.payload.events, ...fetchedEvents]);
    }
    await setDbCache(cacheKey, "battle", bundle, 7 * 24 * 60 * 60 * 1000);
    return bundle;
  }

  const [bundles, result] = await Promise.all([
    hasBattleSelection
      ? Promise.all(targetIds.map((bid) => loadBattleWithDbCache(region, bid)))
      : Promise.resolve([]),
    !hasBattleSelection
      ? getBattlePage(region, { guild, range, sort, minPlayers }, page, asOf).catch(() => null)
      : Promise.resolve(null),
  ]);

  const missed = targetIds.filter((_, i) => !bundles[i]);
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
  const rival = z.string().trim().max(64).optional().catch(undefined).parse(sp.rival);
  const findTeam = (name: string) => teams.find(t => t.key !== "unguilded" && guildKey(t.name) === guildKey(name))?.key;
  const left = guild && findTeam(guild);
  const right = rival && findTeam(rival);
  const analytics = mergedSummary
    ? buildBattleAnalytics(mergedEvents, mergedSummary.roster)
    : null;

  const query = { region, range, sort, minPlayers: String(minPlayers), ...(guild ? { guild } : {}) };
  const filterHref = (overrides: Record<string, string | number>) => {
    const p = new URLSearchParams({
      ...query,
      ...Object.fromEntries(
        Object.entries(overrides).map(([k, v]) => [k, String(v)]),
      ),
    });
    return `/battles?${p.toString()}`;
  };

  return (
    <div className="space-y-6">
      <section
        className={
          mergedSummary ? "battle-search" : "frontier battle-hero battle-search"
        }
      >
        <h1 className={mergedSummary ? "sr-only" : "mb-4 text-3xl font-bold"}>
          길드 전투 분석
        </h1>
        <details open={!mergedSummary}>
          <summary className="cursor-pointer py-2 text-sm font-bold text-amberforge-300">
            길드명 또는 전투 ID로 검색
          </summary>
          <div className="grid max-w-4xl grid-cols-1 gap-3 md:grid-cols-2">
            <form
              key={`guild-${region}-${guild ?? ""}`}
              action="/battles"
              className="search-bar flex items-center gap-1 p-1.5 sm:gap-2 sm:p-2"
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
                placeholder="정확한 길드 이름"
                className="min-w-0 flex-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs"
              />
              <button className="btn-forge min-h-11 shrink-0 px-2 py-2 text-xs sm:px-4 font-bold text-obsidian-950">
                길드 검색
              </button>
            </form>

            <form
              key={`id-${region}-${ids ?? id ?? ""}`}
              action="/battles"
              className="search-bar flex items-center gap-1 p-1.5 sm:gap-2 sm:p-2"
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
                placeholder="전투 ID"
                className="min-w-0 flex-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs"
              />
              <button className="btn-forge min-h-11 shrink-0 px-2 py-2 text-xs sm:px-4 font-bold text-obsidian-950">
                전투 조회
              </button>
            </form>
          </div>
          <p className="mt-2 text-xs text-slate-300">
            전투 ID를 쉼표로 구분하면 최대 5개까지 합산할 수 있습니다.
          </p>
        </details>
      </section>

      {/* Filter Bar when browsing battles */}
      {!hasBattleSelection && (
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

      {!parsed.success || invalidIds ? (
        <p role="alert">서버와 전투 ID를 확인하세요. 양의 정수로 최대 5개까지 입력할 수 있습니다.</p>
      ) : hasBattleSelection && !mergedSummary ? (
        <p role="alert">
          전투 #{targetIds.join(", #")} · {notFoundIds.size === targetIds.length
            ? "해당 서버에서 전투를 찾지 못했습니다. 서버와 ID를 확인하세요."
            : "전투 기록을 불러오지 못했습니다. 잠시 후 다시 시도하세요."}
        </p>
      ) : null}

      {!hasBattleSelection && (result ? (
        <div id="battle-results" className="scroll-mt-24 space-y-4">
          <p className="text-xs text-slate-400" data-testid="battle-coverage">
            서버 전체 수집 범위 · {result.oldest?.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) ?? "수집 대기"}
            부터 · 마지막 갱신 {result.checked?.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) ?? "미확인"} (한국 시간)
            {(!result.checked || Date.now() - result.checked.getTime() > 900000) &&
              <strong className="text-amberforge-300"> · 수집 지연 가능성</strong>}
            {result.oldest && result.oldest.getTime() > result.asOf - (range === "week" ? 7 : 1) * 86400000 + 1800000 &&
              <strong className="text-amberforge-300"> · 선택 기간 중 일부만 수집됨</strong>}
          </p>
          {guild && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amberforge-500/30 bg-amberforge-500/10 px-4 py-2 text-sm">
              <span className="min-w-0 break-all"><strong className="text-amberforge-300">{guild}</strong> 참여 전투</span>
              <RememberGuild server={region} name={guild} />
              <Bookmark region={region} guild={guild} />
              <Link className="py-2 text-slate-200 underline" href={filterHref({ guild: "" })}>전체 길드 보기</Link>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-300">
            <p aria-live="polite">
              총 <strong className="text-amberforge-300">{result.total.toLocaleString("ko-KR")}</strong>건
              {result.total > 0 && ` · ${(result.page - 1) * battlePageSize + 1}–${Math.min(result.page * battlePageSize, result.total)}건 표시`}
            </p>
            <form action="/battles#battle-results">
              {Object.entries(query).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))}
              <button className="py-2 font-semibold text-amberforge-300 hover:underline">최신 기록 보기</button>
            </form>
          </div>
          {result.guildStats && (
            <section aria-label="길드 기간 통계" className="panel-surface space-y-2 p-4 text-sm">
              <h2 className="font-bold text-amberforge-200">{guild} · 전체 검색 기간</h2>
              <p>참여율 {((result.guildStats.total / Math.max(1,result.guildStats.eligible)) * 100).toFixed(2)}% ·
                인원 조건에 맞는 서버 전투 {result.guildStats.eligible.toLocaleString("ko-KR")}건 중 {result.guildStats.total}건 참여</p>
              <p className="text-jade-300">누적 전과 {result.guildStats.covered
                ? `${result.guildStats.kills.toLocaleString("ko-KR")}킬 / ${result.guildStats.deaths.toLocaleString("ko-KR")}데스`
                : "확인 대기"} · 길드별 전과 확인 {result.guildStats.covered}/{result.guildStats.total}건</p>
              <h3 className="border-t border-obsidian-700 pt-3 font-bold text-amberforge-200">라이벌 전적 · 직접 교전</h3>
              <p className="text-xs text-slate-300">참여 전투 {result.guildStats.total}건 중 상세 킬 기록 {result.guildStats.detailed}건 · 전체 킬 수와 일치 {result.guildStats.complete}건</p>
              <p className="text-xs text-slate-400">두 길드 사이의 킬과 데스만 집계합니다. 전체 킬 수와 일치하는 전투에서만 킬 차이로 우세·동률·열세를 판정합니다. 실제 전투 승패와 다를 수 있습니다.</p>
              {result.guildStats.opponents.length === 0 && <p>확인된 상대 없음</p>}
              {result.guildStats.opponents.length > 0 && (
                <div className="max-h-80 divide-y divide-obsidian-800 overflow-auto">
                  {result.guildStats.opponents.map(rival => (
                    <details key={rival.name} className="py-2">
                      <summary className="cursor-pointer break-words">
                        <strong className="text-amberforge-300">{rival.name}</strong> · {rival.fights}회 · {rival.kills}킬 / {rival.deaths}데스
                        <span className="ml-2 text-xs text-slate-300">{rival.wins}우세 · {rival.draws}동률 · {rival.losses}열세</span>
                      </summary>
                      <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
                        <span>최근 맞대결</span>
                        {rival.battles.map(id => (
                          <Link key={id} className="py-2 text-sky-300 underline" href={filterHref({ id, rival: rival.name, page: result.page, asOf: result.asOf }) + "#duel"}>#{id}</Link>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              )}
              <p>함께 등장 · {result.guildStats.frequent.map(([name,n]) => name + " " + n + "회").join(" · ") || "없음"}</p>
              <p className="text-xs text-slate-400">함께 등장한 길드에는 아군도 포함됩니다. 이전 기록 중 길드 전과가 없는 전투는 합산에서 제외합니다.</p>
            </section>
          )}
          <BattleListTable
            key={JSON.stringify(query)}
            selectionScope={JSON.stringify(query)}
            listHref={filterHref({ page: result.page, asOf: result.asOf })}
            title={`${regions[region]} 서버 ${range === "week" ? "최근 7일" : "최근 24시간"} 전투 (${minPlayers > 0 ? `${minPlayers}명+ · ` : ""}${sort === "recent" ? "최신순" : "명성순"})`}
            guild={guild}
            items={result.items}
          />
          {result.pages > 1 && (
            <BattlePagination
              page={result.page} pages={result.pages}
              query={{ ...query, asOf: String(result.asOf) }}
            />
          )}
        </div>
      ) : (
        <p role="alert">전투 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
      ))}

      {mergedSummary && analytics && (
        <section className="panel-surface battle-report space-y-5 p-2.5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-slate-50">
                {regions[region]} ·{" "}
                {isMulti
                  ? `전투 합산 분석 (${mergedSummary.ids.length}건: #${mergedSummary.ids.join(", #")})`
                  : `전투 #${mergedSummary.id}`}
              </h2>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                {new Date(mergedSummary.startTime).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}{" "}
                KST · 참가{" "}
                <strong className="text-sky-300">
                  {analytics.players.length}명
                </strong>{" "}
                ·{" "}
                <strong className="text-crimson-400">
                  {mergedSummary.totalKills}킬
                </strong>{" "}
                (분석 이벤트 {analytics.totalEventsParsed}건) · 길드{" "}
                {analytics.guilds.length}개 · 연합 {analytics.alliances.length}
                개
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={filterHref({ page, asOf }) + "#battle-results"}
                className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-300 hover:border-amberforge-400"
              >
                ← 전투 목록
              </Link>
              {!isMulti && (
                <Bookmark region={region} battle={mergedSummary.id} />
              )}
            </div>
          </div>

          {missed.length > 0 && <p role="alert" className="text-sm text-amberforge-300">
            {targetIds.length}개 중 {validBundles.length}개만 분석했습니다. 조회 실패 {missed.map(n => "#" + n).join(", ")}{" "}
            <a className="underline" href={filterHref({ page, asOf, ids: targetIds.join(",") })}>다시 시도</a>
          </p>}
          <p className="text-xs text-slate-400">
            공식 명단 {mergedSummary.roster.length}명 · 교전 기록에서 추가 확인 {analytics.players.length - mergedSummary.roster.length}명 ·
            킬 기록 {mergedEvents.length}/{mergedSummary.totalKills}건
            {mergedSummary.totalKills > 0 && ` (${Math.min(100, Math.floor(100 * mergedEvents.length / mergedSummary.totalKills))}%)`}
            {mergedEvents.length < mergedSummary.totalKills && " · 일부 기록 누락으로 세부 통계가 달라질 수 있습니다."}
          </p>
          {isMulti && <details className="text-sm">
            <summary className="cursor-pointer text-amberforge-300">전투별 시각과 킬 기여도</summary>
            {validBundles.map(({summary, events}) => <p key={summary.id} className="mt-2">
              #{summary.id} · {new Date(summary.startTime).toLocaleString("ko-KR", {timeZone:"Asia/Seoul"})} KST · {summary.totalKills}킬
              ({Math.round(summary.totalKills * 100 / Math.max(1, mergedSummary?.totalKills ?? 0))}%) · 기록 {events.length}건
            </p>)}
          </details>}
          <nav
            aria-label="전투 분석 바로가기"
            className="battle-jumps sticky z-20 grid grid-cols-4 rounded-lg border border-amberforge-400/30 bg-obsidian-950 shadow-lg sm:grid-cols-8"
          >
            <a href="#overview">개요</a>
            <a href="#standings">성적</a>
            <a href="#composition">조합</a>
            <a href="#ranking">랭킹</a>
            {analytics.killFeed.length > 0 && <a href="#killboard">킬보드</a>}
            <a href="#duel">맞대결</a>
            <a href="#roster">명단</a>
            <a href="#kill-feed">로그</a>
          </nav>
          <BattleAnalyticsBoard
            key={region + mergedSummary.ids.join(",")}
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

          <div id="duel" className="border-t border-obsidian-800 pt-3">
            <h3 className="mb-4 text-base font-extrabold text-slate-100">
              길드 1:1 맞대결 · 교전 로그
            </h3>
            {rival && (!left || !right) && <p role="status">요청한 길드 쌍을 명단에서 확인하지 못해 기본 맞대결을 표시합니다.</p>}
            <CompareGuilds
              key={JSON.stringify([region, mergedSummary.ids, left, right])}
              initialPair={left && right && left !== right ? [left, right] : undefined}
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
