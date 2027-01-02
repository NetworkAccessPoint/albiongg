import { Suspense } from "react";
import { CharacterRecords } from "@/components/character-records";
import { CharacterSearchForm } from "@/components/character-search-panel";
import { GuildCrest } from "@/components/heraldry";
import { Loadout } from "@/components/loadout";
import { Bookmark } from "@/components/bookmarks";
import { CompareGuilds } from "@/components/compare-guilds";
import { battleFeed } from "@/lib/albion/comparison";
import Link from "next/link";
import { z } from "zod";
import {
  loadouts,
  battleEvents,
  battleSummary,
  weaponLabel,
  searchPlayers,
  history,
  observedTeams,
  regions,
  uniqueEvents,
  weaponStats,
  type Fighter,
} from "@/lib/albion/gameinfo";
import type { AlbionRegion } from "@/lib/albion/types";

export const metadata = { title: "캐릭터 전적 검색 · AlbionGG", robots: { index: false } };

const params = z.object({
  q: z.string().trim().min(1).max(64),
  region: z.enum(["all", "asia", "europe", "americas"]).default("all"),
  battle: z.coerce.number().positive().int().safe().optional(),
});
const time = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});
function path(region: AlbionRegion, name: string, battle?: number) {
  return (
    "/live?region=" +
    region +
    "&q=" +
    encodeURIComponent(name) +
    (battle ? "&battle=" + battle + "#report" : "")
  );
}

async function Report({
  region,
  person,
  battle,
}: {
  region: AlbionRegion;
  person: Fighter;
  battle?: number;
}) {
  const recent = history(region, person);

  const summary = battle
    ? await battleSummary(region, battle).catch(() => null)
    : null;
  const { events, missing } = await recent;
  const kills = events.filter((e) => e.Killer.Id === person.Id).length;
  const selected =
    battle &&
    (summary?.roster.some((p) => p.id === person.Id) ||
      events.some((e) => e.BattleId === battle))
      ? battle
      : undefined;
  const extra = selected
    ? await battleEvents(region, selected, summary?.totalKills)
    : [];
  const rows = selected
    ? uniqueEvents([...events.filter((e) => e.BattleId === selected), ...extra])
    : events;
  const personal = selected
    ? rows
        .filter((e) => e.Killer.Id === person.Id || e.Victim.Id === person.Id)
        .reverse()
    : [];
  const teams = selected ? observedTeams(rows, summary?.roster) : [];
  const own = teams.find((t) => t.members.some((m) => m.id === person.Id));
  const me = own?.members.find((m) => m.id === person.Id);
  const grouped = new Map<number, typeof events>();
  for (const e of events) {
    if (!e.BattleId || e.BattleId < 1) continue;
    const group = grouped.get(e.BattleId) ?? [];
    group.push(e);
    grouped.set(e.BattleId, group);
  }
  return (
    <section className="panel-surface space-y-4 p-3 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="break-all text-2xl font-bold">{person.Name}</h2>
        <span className="badge-amber">{regions[region]}</span>
        {person.GuildName && (
          <span className="flex items-center gap-2">
            <GuildCrest
              region={region}
              guildId={person.GuildId}
              name={person.GuildName}
              size={32}
            />
            {person.GuildName}
          </span>
        )}
        <Bookmark region={region} name={person.Name} />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Link
            prefetch={false}
            href={`/characters/${region}/${encodeURIComponent(person.Name)}?source=live`}
            className="badge-slate py-2 hover:border-amberforge-500/50 hover:text-amberforge-400"
          >
            분석 프로필
          </Link>
          <Link
            prefetch={false}
            href={`/characters/${region}/${encodeURIComponent(person.Name)}?source=live#analysis`}
            className="rounded-lg bg-amberforge-500 px-3.5 py-2 text-xs font-bold text-obsidian-950 transition hover:bg-amberforge-400"
          >
            AI 성향 분석 →
          </Link>
        </div>
      </div>
      <p className="text-xs text-slate-400">
        최근 킬·데스 각 최대 20건 · 한국 시간
      </p>
      {missing.length > 0 && (
        <p role="alert" className="text-amberforge-400">
          {missing.join(" · ")} 기록을 불러오지 못했습니다.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["누적 킬 명성", person.KillFame],
          ["누적 데스 명성", person.DeathFame],
          ["조회된 킬", missing.includes("킬") ? null : kills],
          [
            "조회된 데스",
            missing.includes("데스") ? null : events.length - kills,
          ],
        ].map(([label, n]) => (
          <div
            key={label}
            className="rounded-lg bg-obsidian-950 p-2 text-sm tabular-nums sm:p-4 sm:text-base"
          >
            <p className="text-xs text-slate-400">{label}</p>
            <b>{n?.toLocaleString("ko-KR") ?? "—"}</b>
          </div>
        ))}
      </div>
      {!selected && !rows.length && !missing.length && (
        <p>공개된 전적이 없습니다.</p>
      )}
      {!selected && rows.length > 0 && (
        <CharacterRecords
          key={region + person.Id}
          panels={[
            {
              label: "최근 전적",
              content: (
                <ul className="divide-y divide-obsidian-700">
                  {rows.map((e) => {
                    const kill = e.Killer.Id === person.Id;
                    const opponent = kill ? e.Victim : e.Killer;
                    return (
                      <li
                        key={e.EventId}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-bold">
                            <span
                              className={
                                kill ? "text-jade-400" : "text-crimson-400"
                              }
                            >
                              {kill ? "처치" : "사망"}
                            </span>
                            <span className="break-all">{opponent.Name}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            {time.format(new Date(e.TimeStamp))}
                          </p>
                        </div>
                        <div className="ml-auto text-right">
                          <p className="text-xs text-slate-300">
                            킬 명성{" "}
                            <strong className="tabular-nums text-amberforge-300">
                              {e.TotalVictimKillFame?.toLocaleString("ko-KR") ??
                                "—"}
                            </strong>
                          </p>
                          {e.BattleId && e.BattleId > 0 ? (
                            <Link
                              prefetch={false}
                              href={path(region, person.Name, e.BattleId)}
                              className="inline-block py-1 text-xs text-amberforge-400 hover:underline"
                            >
                              #{e.BattleId} 분석 →
                            </Link>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ),
            },
            {
              label: "주요 전투",
              content: grouped.size ? (
                <section className="space-y-3">
                  <h3 className="font-bold">최근 전적에서 기록이 많은 전투</h3>
                  <p className="text-xs text-slate-400">
                    개인 기록에 남은 교전입니다. 전투를 열면 전체 명단과 길드별
                    전과를 확인할 수 있습니다.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[...grouped]
                      .sort((a, b) => b[1].length - a[1].length)
                      .slice(0, 3)
                      .map(([id, items]) => {
                        const n = items.filter(
                          (e) => e.Killer.Id === person.Id,
                        ).length;
                        return (
                          <Link
                            key={id}
                            prefetch={false}
                            href={path(region, person.Name, id)}
                            className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4 hover:border-amberforge-400"
                          >
                            <p className="text-xs text-slate-400">
                              {time.format(new Date(items[0].TimeStamp))} · #
                              {id}
                            </p>
                            <p className="my-2 font-bold">
                              {n}킬 · {items.length - n}데스
                            </p>
                            <p className="text-sm text-amberforge-400">
                              길드 콤프 분석 →
                            </p>
                          </Link>
                        );
                      })}
                  </div>
                </section>
              ) : (
                <p>전투 ID가 있는 기록이 없습니다.</p>
              ),
            },
            {
              label: "장비·무기",
              content: (
                <>
                  <Loadout region={region} records={loadouts(events, person.Id)} />

                  <div className="space-y-3">
                    <h3 className="font-bold">개인 전적에서 확인된 주무기</h3>
                    <p className="text-xs text-slate-400">
                      조회한 킬·데스 기준이며, 실제 착용 시간과는 다를 수
                      있습니다.
                    </p>
                    {weaponStats(events, person.Id).map((row) => (
                      <div key={row.weapon} className="space-y-1 text-sm">
                        <div className="flex justify-between gap-3">
                          <span>{weaponLabel(row.weapon)}</span>
                          <span className="shrink-0 tabular-nums">
                            {row.kills}킬 · {row.deaths}데스
                          </span>
                        </div>
                        <div className="h-1 rounded bg-obsidian-700">
                          <div
                            className="h-full rounded bg-amberforge-400"
                            style={{
                              width:
                                ((row.kills + row.deaths) / events.length) *
                                  100 +
                                "%",
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ),
            },
          ]}
        />
      )}
      {battle && !selected && (
        <p>선택한 전투의 참여 기록을 확인할 수 없습니다.</p>
      )}
      {selected && (
        <div id="report" className="scroll-mt-24 space-y-3">
          <Link
            className="text-sm text-amberforge-400"
            href={path(region, person.Name)}
          >
            ← 개인 기록
          </Link>
          <Link
            href={`/battles?region=${region}&id=${selected}`}
            prefetch={false}
            className="ml-4 text-sm font-bold text-amberforge-300"
          >
            전체 전투 분석 →
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold">
              전투 #{selected} · 길드별 콤프
            </h3>
            <Bookmark region={region} name={person.Name} battle={selected} />
          </div>
          <p className="text-xs leading-5 text-slate-400">
            {summary
              ? time.format(new Date(summary.startTime)) +
                " · 참가 " +
                summary.roster.length +
                "명 · 처치 기록 " +
                rows.length +
                "/" +
                summary.totalKills +
                "건"
              : "전투 명단 조회 실패 · 확인된 이벤트만 집계"}
            {" · "}역할은 마지막으로 확인된 주무기 기준 추정입니다.
          </p>
          {own && me && (
            <div className="rounded-xl border border-amberforge-500/40 bg-amberforge-500/5 p-4">
              <p className="text-sm">
                {me.name} · {me.weapon ? weaponLabel(me.weapon) : "장비 미확인"}
              </p>
              <p className="my-2 text-2xl font-bold">
                {me.kills}킬 · {me.deaths}데스
              </p>
              {me.guildName && (
                <p className="text-sm text-amberforge-400">
                  {own.name} {own.kills}킬 {own.deaths}데스
                  {own.kills > 0 &&
                    " · 길드 처치 중 " +
                      ((100 * me.kills) / own.kills).toFixed(1) +
                      "%"}
                </p>
              )}
            </div>
          )}
          <details className="rounded-lg border border-obsidian-700 p-4">
            <summary className="cursor-pointer text-sm font-bold">
              장비 보기
            </summary>
            <Loadout region={region} key={selected} records={loadouts(rows, person.Id)} />
          </details>
          {personal.length > 0 && (
            <details open className="rounded-lg border border-obsidian-700 p-4">
              <summary className="cursor-pointer text-sm font-bold">
                개인 교전 타임라인 · {personal.length}건
              </summary>
              {personal.map((e) => {
                const kill = e.Killer.Id === person.Id;
                const opponent = kill ? e.Victim : e.Killer;
                return (
                  <div key={e.EventId} className="mt-3 flex gap-3 text-xs">
                    <time className="tabular-nums text-slate-400">
                      {new Date(e.TimeStamp).toLocaleTimeString("ko-KR", {
                        timeZone: "Asia/Seoul",
                        hour12: false,
                      })}
                    </time>
                    <span
                      className={kill ? "text-jade-400" : "text-crimson-400"}
                    >
                      {kill ? "처치" : "사망"}
                    </span>
                    <span className="flex-1">
                      {opponent.Name}{" "}
                      <span className="text-slate-400">
                        {opponent.GuildName}
                      </span>
                    </span>
                  </div>
                );
              })}
            </details>
          )}
          <CompareGuilds
            key={region + selected + person.Id}
            region={region}
            teams={teams}
            feed={battleFeed(teams, rows)}
            expected={summary?.totalKills}
            playerId={person.Id}
          />
        </div>
      )}
    </section>
  );
}

export default async function Live({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const query = params.safeParse(await searchParams);
  if (!query.success)
    return (
      <Link href="/">
        캐릭터 이름과 서버를 확인해 주세요. 검색으로 돌아가기
      </Link>
    );
  const { q, region, battle } = query.data;
  const targets: AlbionRegion[] =
    region === "all" ? ["asia", "europe", "americas"] : [region];
  return (
    <div className="character-report space-y-5">
      <CharacterSearchForm
        key={`${region}:${q}`}
        initialName={q}
        initialRegion={region}
      />
      <h1 className="sr-only">{q} · 공개 전적</h1>
      {targets.map((r) => (
        <Suspense
          key={`${r}:${q}:${battle ?? ""}`}
          fallback={
            <p
              role="status"
              className="panel-surface p-4 text-sm text-slate-300"
            >
              {regions[r]} 서버 전적 조회 중…
            </p>
          }
        >
          <RegionReport
            region={r}
            q={q}
            battle={region === "all" ? undefined : battle}
          />
        </Suspense>
      ))}
    </div>
  );
}

async function RegionReport({
  region,
  q,
  battle,
}: {
  region: AlbionRegion;
  q: string;
  battle?: number;
}) {
  const result = await searchPlayers(region, q).catch(() => null);
  if (!result)
    return (
      <p className="panel-surface p-4 text-sm">
        {regions[region]} 서버 조회 실패 ·{" "}
        <Link
          prefetch={false}
          className="text-amberforge-400"
          href={path(region, q)}
        >
          다시 조회
        </Link>
      </p>
    );
  const { exact, candidates } = result;
  if (!exact)
    return (
      <div className="panel-surface space-y-3 p-4 text-sm">
        <p className="text-slate-400">
          {regions[region]} 서버에서 정확히 일치하는 캐릭터를 찾지 못했습니다.
        </p>
        {candidates.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-amberforge-400">
              유사한 캐릭터 후보 ({candidates.length}명)
            </p>
            <div className="flex flex-wrap gap-2">
              {candidates.map((cand) => (
                <Link
                  key={cand.Id}
                  prefetch={false}
                  href={path(region, cand.Name)}
                  className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs text-slate-200 transition hover:border-amberforge-500/60 hover:text-amberforge-400"
                >
                  <span className="font-semibold">{cand.Name}</span>
                  {cand.GuildName ? (
                    <span className="ml-1.5 text-slate-400">
                      [{cand.GuildName}]
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    );

  return <Report region={region} person={exact} battle={battle} />;
}
