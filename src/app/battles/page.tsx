import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { Bookmark } from "@/components/bookmarks";
import { z } from "zod";
import { CompareGuilds } from "@/components/compare-guilds";
import { battleFeed } from "@/lib/albion/comparison";
import {
  battleSummary,
  battleEvents,
  observedTeams,
  regions,
  type KillEvent,
} from "@/lib/albion/gameinfo";
import { getDbCache, setDbCache } from "@/lib/db-cache";
import {
  getRecentTopBattles,
  searchGuildRecentBattles,
  type LiveBattleItem,
} from "@/lib/albion/live-battles";

export const dynamic = "force-dynamic";

const params = z.object({
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  id: z.coerce.number().positive().int().safe().optional(),
  guild: z.string().trim().max(64).optional(),
});

function formatFame(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function BattleList({
  title,
  items,
}: {
  title: string;
  items: LiveBattleItem[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-slate-100">{title}</h2>
      <div className="panel-surface divide-y divide-obsidian-800 overflow-hidden">
        {items.map((b) => (
          <Link
            key={b.id}
            prefetch={false}
            href={`/battles?region=${b.region}&id=${b.id}`}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-obsidian-900/60 sm:px-5"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-amberforge-400">
                  #{b.id}
                </span>
                <span className="truncate text-sm font-bold text-slate-100">
                  {b.topGuilds
                    .slice(0, 3)
                    .map((g) => (g.alliance ? `[${g.alliance}] ${g.name}` : g.name))
                    .join(" vs ") || "대규모 교전"}
                </span>
              </div>
              <p className="text-xs text-slate-400 tabular-nums">
                {new Date(b.startTime).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}{" "}
                KST
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Users size={13} className="text-slate-400" />
                {b.playerCount}명
              </span>
              <span className="font-bold text-jade-400">{b.totalKills}킬</span>
              <span className="font-semibold text-amberforge-300">
                명성 {formatFame(b.totalFame)}
              </span>
              <ArrowRight size={15} className="text-slate-500" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function Battles({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const sp = await searchParams;
  const rawId = typeof sp.id === "string" && sp.id.trim() === "" ? undefined : sp.id;
  const parsed = params.safeParse({
    region: sp.region,
    id: rawId,
    guild: typeof sp.guild === "string" ? sp.guild : undefined,
  });
  const { region, id, guild } = parsed.success
    ? parsed.data
    : { region: "asia" as const, id: undefined, guild: undefined };

  type CachedBattle = {
    summary: Awaited<ReturnType<typeof battleSummary>>;
    events: KillEvent[];
  };

  async function loadBattleWithDbCache(
    r: "asia" | "europe" | "americas",
    battleId: number,
  ): Promise<CachedBattle | null> {
    const cacheKey = `battle:${r}:${battleId}`;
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
    // Cache completed battle data in PostgreSQL for 7 days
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
      ? getRecentTopBattles(region, 12).catch(() => [])
      : Promise.resolve([]),
  ]);

  const summary = battleBundle?.summary ?? null;
  const events = battleBundle?.events ?? [];
  const teams = observedTeams(events, summary?.roster);

  return (
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <p className="text-xs tracking-[.25em] text-amberforge-400">
          ALBION · GUILD BATTLES
        </p>
        <h1 className="my-3 text-3xl font-bold">길드 전투 분석</h1>
        <p className="mb-6 text-sm text-slate-200">
          길드 이름 또는 전투 ID로 참전 길드의 조합과 교전 기록을 비교하세요.
        </p>

        <div className="grid max-w-4xl gap-3 md:grid-cols-2">
          {/* Guild Name Search */}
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

          {/* Battle ID Lookup */}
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
        <BattleList
          title={`${regions[region]} · ${guildResult.guild.name} 최근 전투 (${guildResult.battles.length}건)`}
          items={guildResult.battles}
        />
      )}

      {!id && !guild && (
        <BattleList
          title={`${regions[region]} 서버 최근 24시간 대형 전투`}
          items={topBattles}
        />
      )}

      {summary && (
        <section className="panel-surface space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">
              {regions[region]} · 전투 #{id}
            </h2>
            <Bookmark region={region} battle={summary.id} />
          </div>
          <p className="text-sm text-slate-300">
            {new Date(summary.startTime).toLocaleString("ko-KR", {
              timeZone: "Asia/Seoul",
            })}{" "}
            KST · 참가 {summary.roster.length}명 · {summary.totalKills}킬
          </p>
          <CompareGuilds
            key={region + id}
            region={region}
            teams={teams}
            feed={battleFeed(teams, events)}
            expected={summary.totalKills}
          />
        </section>
      )}
    </div>
  );
}
