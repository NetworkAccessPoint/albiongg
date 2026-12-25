import Link from "next/link";
import { Bookmark } from "@/components/bookmarks";
import { z } from "zod";
import { CompareGuilds } from "@/components/compare-guilds";
import { battleFeed } from "@/lib/albion/comparison";
import {
  battleSummary,
  battleEvents,
  observedTeams,
  regions,
} from "@/lib/albion/gameinfo";

const params = z.object({
  region: z.enum(["asia", "europe", "americas"]).default("asia"),
  id: z.coerce.number().positive().int().safe().optional(),
});

export default async function Battles({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const parsed = params.safeParse(await searchParams);
  const { region, id } = parsed.success
    ? parsed.data
    : { region: "asia" as const, id: undefined };
  const summary = id ? await battleSummary(region, id).catch(() => null) : null;
  const events = summary
    ? await battleEvents(region, summary.id, summary.totalKills)
    : [];
  const teams = observedTeams(events, summary?.roster);
  return (
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <p className="text-xs tracking-[.25em] text-amberforge-400">
          ALBION · GUILD BATTLES
        </p>
        <h1 className="my-3 text-3xl font-bold">길드 전투 분석</h1>
        <p className="mb-6 text-sm text-slate-200">
          전투 ID로 참전 길드의 콤프와 교전 기록을 비교하세요.
        </p>
        <form
          key={id}
          action="/battles"
          className="search-bar flex max-w-xl flex-wrap gap-2 p-2"
        >
          <select
            aria-label="서버"
            name="region"
            defaultValue={region}
            className="rounded-lg bg-obsidian-950 p-3 text-sm"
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
            placeholder="전투 ID"
            className="min-w-32 flex-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2"
          />
          <button className="btn-forge w-full px-6 py-3 text-sm font-bold text-obsidian-950 sm:w-auto">
            전투 조회
          </button>
        </form>
      </section>
      {!parsed.success ? (
        <p role="alert">서버와 숫자로 된 전투 ID를 확인하세요.</p>
      ) : id && !summary ? (
        <p role="alert">
          전투 #{id}을 불러오지 못했습니다. 서버와 전투 ID를 확인하거나 잠시 후
          다시 시도하세요.
        </p>
      ) : null}
      {!id && (
        <p className="text-sm text-slate-300">
          전투 ID는 캐릭터 전적의 ‘콤프 보기’ 옆에서 확인할 수 있습니다.{" "}
          <Link href="/" className="text-amberforge-400">
            캐릭터 검색 →
          </Link>
        </p>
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
