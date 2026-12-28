import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BattleAnalyticsBoard } from "@/components/battle-analytics-board";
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
  type KillEvent,
} from "@/lib/albion/gameinfo";
import {
  getRecentTopBattles,
  searchGuildRecentBattles,
  type LiveBattleItem,
} from "@/lib/albion/live-battles";
import { getDbCache, setDbCache } from "@/lib/db-cache";

export const dynamic = "force-dynamic";

const params = z.object({
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  id: z.coerce.number().positive().int().safe().optional(),
  guild: z.string().trim().max(64).optional(),
  range: z.enum(["day", "week"]).default("day"),
  sort: z.enum(["totalfame", "recent"]).default("totalfame"),
  minPlayers: z.coerce.number().int().min(0).max(500).default(10),
});

function formatFame(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function BattleListTable({
  title,
  items,
}: {
  title: string;
  items: LiveBattleItem[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-slate-100">{title}</h2>
      {items.length === 0 ? (
        <p className="panel-surface p-6 text-sm text-slate-400">
          조건에 해당하는 전투가 없습니다. 최소 인원 필터를 낮추거나 기간을
          변경해 보세요.
        </p>
      ) : (
        <div className="panel-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-obsidian-700 bg-obsidian-950/80 text-[11px] text-slate-400">
                <th className="px-4 py-3">시각 (KST)</th>
                <th className="px-4 py-3">참전 길드 · 연합</th>
                <th className="px-4 py-3 text-right">인원</th>
                <th className="px-4 py-3 text-right">킬</th>
                <th className="px-4 py-3 text-right">총 명성</th>
                <th className="px-4 py-3 text-right">분석</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-obsidian-800 tabular-nums">
              {items.map((b) => (
                <tr key={b.id} className="transition hover:bg-obsidian-900/60">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                    {new Date(b.startTime).toLocaleString("ko-KR", {
                      timeZone: "Asia/Seoul",
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                    <span className="ml-2 font-mono text-[10px] text-slate-500">
                      #{b.id}
                    </span>
                  </td>
                  <td className="max-w-md truncate px-4 py-3 font-semibold text-slate-100">
                    {b.topGuilds
                      .map((g) => (g.alliance ? `[${g.alliance}] ${g.name}` : g.name))
                      .join(", ") || "대규모 교전"}
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold text-sky-300">
                    {b.playerCount}
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold text-crimson-400">
                    {b.totalKills}
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold text-amberforge-300">
                    {formatFame(b.totalFame)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      prefetch={false}
                      href={`/battles?region=${b.region}&id=${b.id}`}
                      className="inline-flex items-center gap-1 font-bold text-amberforge-400 hover:underline"
                    >
                      상세 <ArrowRight size={13} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function Battles({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const sp = await searchParams;
  const rawId =
    typeof sp.id === "string" && sp.id.trim() === "" ? undefined : sp.id;
  const parsed = params.safeParse({
    region: sp.region,
    id: rawId,
    guild: typeof sp.guild === "string" ? sp.guild : undefined,
    range: sp.range,
    sort: sp.sort,
    minPlayers: sp.minPlayers,
  });
  const { region, id, guild, range, sort, minPlayers } = parsed.success
    ? parsed.data
    : {
        region: "asia" as const,
        id: undefined,
        guild: undefined,
        range: "day" as const,
        sort: "totalfame" as const,
        minPlayers: 10,
      };

  type CachedBattle = {
    summary: Awaited<ReturnType<typeof battleSummary>>;
    events: KillEvent[];
  };

  async function loadBattleWithDbCache(
    r: "asia" | "europe" | "americas",
    battleId: number,
  ): Promise<CachedBattle | null> {
    const cacheKey = `battle:${r}:${battleId}:v2`;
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
    await setDbCache(cacheKey, "battle", bundle, 7 * 24 * 60 * 60 * 1000);
    return bundle;
  }

  const [battleBundle, guildResult, topBattles] = await Promise.all([
    id ? loadBattleWithDbCache(region, id) : Promise.resolve(null),
    !id && guild
      ? searchGuildRecentBattles(region, guild).catch(() => ({
          guild: null,
          battles: [],
        }))
      : Promise.resolve(null),
    !id && !guild
      ? getRecentTopBattles(region, 20, { range, sort, minPlayers }).catch(
          () => [],
        )
      : Promise.resolve([]),
  ]);

  const summary = battleBundle?.summary ?? null;
  const events = battleBundle?.events ?? [];
  const teams = observedTeams(events, summary?.roster);
  const analytics = summary
    ? buildBattleAnalytics(events, summary.roster)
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
          연합·길드 성적표, 딜/힐/킬 MVP, 역할별 무기 조합, 참가자 랭킹까지
          한눈에 분석하세요.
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
            key={`id-${region}-${id ?? ""}`}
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
              name="id"
              inputMode="numeric"
              pattern="[0-9]+"
              maxLength={16}
              defaultValue={id}
              placeholder="전투 ID (숫자)"
              className="min-w-28 flex-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs"
            />
            <button className="btn-forge px-4 py-2 text-xs font-bold text-obsidian-950">
              전투 조회
            </button>
          </form>
        </div>
      </section>

      {/* AlbionBB-style Filter Bar when browsing battles */}
      {!id && !guild && (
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
                    ? "bg-sky-500/25 text-sky-300 border border-sky-400/50"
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
      ) : id && !summary ? (
        <p role="alert">
          전투 #{id}을 불러오지 못했습니다. 서버와 전투 ID를 확인하거나 잠시 후
          다시 시도하세요.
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

      {!id && !guild && (
        <BattleListTable
          title={`${regions[region]} 서버 ${range === "week" ? "최근 7일" : "최근 24시간"} 전투 (${minPlayers > 0 ? `${minPlayers}명+ · ` : ""}${sort === "recent" ? "최신순" : "명성순"})`}
          items={topBattles}
        />
      )}

      {summary && analytics && (
        <section className="panel-surface space-y-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-slate-50">
                {regions[region]} · 전투 #{id}
              </h2>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                {new Date(summary.startTime).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}{" "}
                KST · 참가{" "}
                <strong className="text-sky-300">
                  {summary.roster.length}명
                </strong>{" "}
                ·{" "}
                <strong className="text-crimson-400">
                  {summary.totalKills}킬
                </strong>{" "}
                · 길드 {analytics.guilds.length}개 · 연합{" "}
                {analytics.alliances.length}개
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/battles?region=${region}`}
                className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-300 hover:border-amberforge-400"
              >
                ← 전투 목록
              </Link>
              <Bookmark region={region} battle={summary.id} />
            </div>
          </div>

          <BattleAnalyticsBoard region={region} analytics={analytics} />

          <div className="border-t border-obsidian-800 pt-6">
            <h3 className="mb-4 text-base font-extrabold text-slate-100">
              길드 1:1 맞대결 · 상세 킬 피드
            </h3>
            <CompareGuilds
              key={region + id}
              region={region}
              teams={teams}
              feed={battleFeed(teams, events)}
              expected={summary.totalKills}
            />
          </div>
        </section>
      )}
    </div>
  );
}
