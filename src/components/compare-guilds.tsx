"use client";
import { GuildCrest } from "./heraldry";
import { BattleChart } from "./battle-chart";
import { useState } from "react";
import {
  directKills,
  mostEngaged,
  type Team,
  type Feed,
} from "@/lib/albion/comparison";
import { weaponLabel } from "@/lib/albion/gameinfo";
import type { AlbionRegion } from "@/lib/albion/types";
import Link from "next/link";

type Props = {
  teams: Team[];
  feed: Feed;
  region: AlbionRegion;
  playerId?: string;
  initialPair?: [string, string];
  expected?: number;
};

export function CompareGuilds({
  teams,
  feed,
  region,
  playerId,
  initialPair,
  expected,
}: Props) {
  const guilds = teams.filter((t) => t.key !== "unguilded");
  const [leftKey, setLeft] = useState(
    () =>
      initialPair?.[0] ?? guilds.find((t) => t.members.some((m) => m.id === playerId))?.key ??
      guilds[0]?.key,
  );
  const [rightKey, setRight] = useState<string | undefined>(initialPair?.[1]);
  const [filter, setFilter] = useState("");
  const [onlyPair, setOnlyPair] = useState(!!initialPair);
  const left = guilds.find((t) => t.key === leftKey);
  const right =
    left &&
    (guilds.find((t) => t.key === rightKey && t.key !== left.key) ??
      mostEngaged(guilds, feed, left.key));
  const pair = left && right ? directKills(feed, left.key, right.key) : [];
  const wins = pair.filter((e) => e.from === leftKey).length;
  const roles = Array.from(
    new Set([left, right].flatMap((t) => t?.members.map((m) => m.label) ?? [])),
  );
  const ordered = [...teams].sort(
    (a, b) =>
      Number(b === left) - Number(a === left) ||
      Number(b === right) - Number(a === right),
  );
  const query = filter.trim().toLowerCase();
  const visible = ordered.filter((t) =>
    [t.name, t.alliance, ...t.members.map((m) => m.name)].some((s) =>
      s?.toLowerCase().includes(query),
    ),
  );
  const shown = onlyPair ? pair : feed;

  return (
    <div className="space-y-5">
      {expected !== undefined && feed.length < expected && (
        <p role="status" className="text-sm text-amberforge-400">
          전체 {expected}건 중 {feed.length}건만 확인되어 직접 교전 수와 장비
          정보가 일부 빠질 수 있습니다.
        </p>
      )}
      {left && right && (
        <section className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4 sm:p-6">
          <h3 className="font-bold">길드 맞대결</h3>
          <p className="mb-4 mt-1 text-xs leading-5 text-slate-400">
            {initialPair ? "라이벌 전적에서 선택한 두 길드를 먼저 보여줍니다." : "기준 길드와 처치를 가장 많이 주고받은 길드를 먼저 보여줍니다."}
            {" "}전투 전체 전과와 직접 교전 기록을 구분해 보세요.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[left, right].map((team, i) => (
              <div key={i} className="min-w-0">
                <div className="mb-2 flex items-center gap-2">
                  <GuildCrest
                    region={region}
                    guildId={team.members[0]?.guildId}
                    name={team.name}
                  />
                  <span className="text-xs text-slate-400">
                    {team.alliance ? "[" + team.alliance + "] " : ""}
                    {team.name}
                  </span>
                </div>
                <select
                  aria-label={i ? "비교 길드" : "기준 길드"}
                  className={
                    "w-full truncate rounded-lg border border-obsidian-600 bg-obsidian-900 p-2 text-sm font-bold " +
                    (i ? "text-sky-300" : "text-amberforge-400")
                  }
                  value={team.key}
                  onChange={(e) => {
                    if (i) setRight(e.target.value);
                    else {
                      setLeft(e.target.value);
                      setRight(undefined);
                      setOnlyPair(false);
                    }
                    setFilter("");
                  }}
                >
                  {guilds
                    .filter((t) => !i || t !== left)
                    .map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.name}
                      </option>
                    ))}
                </select>
                <p className="mt-2 text-xs text-slate-300">
                  {team.members.length}명 · {team.kills}킬 {team.deaths}데스
                </p>
              </div>
            ))}
          </div>
          <div className="my-5 text-center text-xs text-slate-400">
            직접 교전 킬
            <div className="mt-1 text-3xl font-extrabold tabular-nums">
              <span className="text-amberforge-400">{wins}</span> :{" "}
              <span className="text-sky-300">{pair.length - wins}</span>
            </div>
          </div>
          {roles.map((role) => (
            <div
              key={role}
              className="my-2 grid grid-cols-[1fr_76px_1fr] items-center text-center text-xs"
            >
              {[left, right].map((t, i) => {
                const count = t.members.filter((m) => m.label === role).length;
                return (
                  <div
                    key={i}
                    className={
                      "flex items-center gap-2 tabular-nums " +
                      (i ? "col-start-3 row-start-1 flex-row-reverse" : "")
                    }
                  >
                    <b>{count}</b>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-obsidian-800">
                      <div
                        className={
                          "h-full " +
                          (i ? "bg-sky-400" : "ml-auto bg-amberforge-500")
                        }
                        style={{
                          width: (100 * count) / t.members.length + "%",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              <span className="col-start-2 row-start-1">{role}</span>
            </div>
          ))}
          <p className="mt-4 text-xs text-slate-400">
            숫자는 인원, 막대는 각 길드 내 비중입니다. 역할은 마지막으로 확인된
            주무기로 추정합니다.
          </p>
          <a
            href="#kill-feed"
            onClick={() => setOnlyPair(true)}
            className="mt-4 inline-block text-sm font-semibold text-amberforge-400"
          >
            맞대결 로그 {pair.length}건 보기 ↓
          </a>
        </section>
      )}
      {left && <BattleChart key={left.key} guild={left} feed={feed} />}
      <div
        id="roster"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <h3 className="font-bold">참가 명단</h3>
        <input
          className="w-full rounded-lg border border-obsidian-600 bg-obsidian-950 px-3 py-2 text-sm sm:w-64"
          type="search"
          placeholder="길드 · 연합 · 캐릭터 검색"
          aria-label="참가 명단 검색"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        {!visible.length && (
          <p className="text-sm text-slate-400">일치하는 참가자가 없습니다.</p>
        )}
        {visible.map((t) => (
          <details
            key={t.key}
            open={t === left || !!query}
            className="rounded-lg bg-obsidian-950 p-4"
          >
            <summary className="cursor-pointer text-sm">
              <GuildCrest
                region={region}
                guildId={t.members[0]?.guildId}
                name={t.name}
                size={28}
              />{" "}
              <b>
                {t.alliance ? "[" + t.alliance + "] " : ""}
                {t.name} · {t.members.length}명
              </b>{" "}
              · {t.kills}킬 {t.deaths}데스
              <span className="mt-2 block text-xs leading-5 text-amberforge-400">
                {t.summary}
              </span>
            </summary>
            {t.members.map((m) => (
              <div
                key={m.id}
                className={
                  "grid grid-cols-[1fr_0.7fr_1.4fr_auto] items-center gap-2 border-t border-obsidian-800 py-3 text-xs " +
                  (m.id === playerId ||
                  (query && m.name.toLowerCase().includes(query))
                    ? "text-amberforge-400"
                    : "text-slate-300")
                }
              >
                <Link
                  prefetch={false}
                  className="underline decoration-obsidian-600 underline-offset-4 hover:text-amberforge-400"
                  href={{ pathname: "/live", query: { q: m.name, region } }}
                >
                  {m.name}
                </Link>
                <span>{m.label}</span>
                <span title={m.weapon}>
                  {m.weapon ? weaponLabel(m.weapon) : "—"}
                </span>
                <span>
                  {m.kills}킬 {m.deaths}데스
                </span>
              </div>
            ))}
          </details>
        ))}
      </div>
      <section id="kill-feed" className="scroll-mt-24">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">처치 로그 · {shown.length}건</h3>
          {right && (
            <div className="flex gap-1">
              {["전체", "맞대결"].map((label, i) => (
                <button
                  key={label}
                  className="rounded-lg px-3 py-2 text-xs aria-pressed:bg-obsidian-700 aria-pressed:text-amberforge-400"
                  aria-pressed={onlyPair === !!i}
                  onClick={() => setOnlyPair(!!i)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {onlyPair && (
          <p className="mb-3 text-sm">
            {left?.name} vs {right?.name}
          </p>
        )}
        {!shown.length && (
          <p className="text-sm text-slate-400">확인된 처치 기록이 없습니다.</p>
        )}
        {shown.map((e) => (
          <div
            key={e.id}
            className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2 border-t border-obsidian-700 py-3 text-xs sm:grid-cols-[100px_1fr_auto_1fr_120px]"
          >
            <time className="text-slate-400">{e.time}</time>
            <span
              className={
                left && e.from === left.key
                  ? "text-amberforge-400"
                  : right && e.from === right.key
                    ? "text-sky-300"
                    : ""
              }
            >
              {e.killer}
            </span>
            →<span>{e.victim}</span>
            <span className="col-span-4 text-right text-slate-400 sm:col-span-1">
              명성 {e.fame?.toLocaleString("ko-KR") ?? "—"}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
