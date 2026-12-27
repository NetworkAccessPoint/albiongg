"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Swords, ArrowRight, Axe, PawPrint } from "lucide-react";
import {
  composition,
  matchup,
  battles,
  guild,
  player,
  profilePath,
  stats,
} from "@/lib/albion/battles";

export function BattleLog() {
  const [mine, setMine] = useState(false);
  return (
    <section id="battles" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Swords className="text-amberforge-400" size={21} />
            길드 전투 기록
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {guild} · 아시아 · 예시 전투 {battles.length}건 · 한국 시간
          </p>
        </div>
        <div className="flex rounded-lg border border-obsidian-700 bg-obsidian-900 p-1 text-xs">
          {["길드 전과", player].map((label, i) => (
            <button
              key={label}
              aria-pressed={mine === !!i}
              onClick={() => setMine(!!i)}
              className="rounded-md px-3 py-2 text-slate-400 aria-pressed:bg-obsidian-700 aria-pressed:text-white"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="panel-surface divide-y divide-obsidian-700 overflow-hidden">
        {battles.map((b) => {
          const Weapon = b.weapon === "곰발바닥" ? PawPrint : Axe;
          const score = stats(b, mine ? [player] : b.allies);
          return (
            <details className="group" key={b.id}>
              <summary className="battle-row cursor-pointer list-none hover:bg-obsidian-800">
                <span className="flex items-center gap-3">
                  <span className="weapon-medal" title={b.weapon}>
                    <Weapon size={23} />
                  </span>
                  <span>
                    <strong className="block text-sm">
                      <span className="mr-1 text-xs text-amberforge-400">
                        VS
                      </span>{" "}
                      {b.enemy}{" "}
                    </strong>
                    <span className="text-xs text-slate-400">
                      {b.date} · {b.events[0][0].slice(0, 5)} ·{" "}
                      {b.allies.length} 대 {b.rivals.length}
                    </span>
                  </span>
                </span>
                <span className="text-sm tabular-nums">
                  <b className="text-jade-400">{score.kills}킬</b>{" "}
                  <span className="text-slate-500">/</span>{" "}
                  <b className="text-crimson-400">{score.deaths}데스</b>
                </span>
                <span className="text-sm tabular-nums">
                  <span className="mr-2 text-xs text-slate-400">킬 명성</span>
                  {score.fame.toLocaleString("ko-KR")}
                </span>
                <ChevronDown
                  size={18}
                  className="text-slate-400 group-open:rotate-180"
                />
              </summary>
              <div className="space-y-4 bg-obsidian-950 p-4 sm:px-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  {[b.allies, b.rivals].map((team, i) => (
                    <div key={i} className="text-xs leading-6 text-slate-300">
                      <b className={i ? "text-crimson-400" : "text-jade-400"}>
                        {i ? b.enemy : guild} · {team.length}명
                      </b>
                      <p className="mb-2">{composition(b, team).label}</p>
                      {composition(b, team).lineup.map(
                        ({ name, weapon, role }) => (
                          <div
                            key={name}
                            className="flex gap-2 border-t border-obsidian-800 py-1"
                          >
                            <span className="w-14 text-slate-400">{role}</span>
                            {name}
                            <span className="ml-auto">{weapon}</span>
                          </div>
                        ),
                      )}
                    </div>
                  ))}
                </div>
                <p className="rounded-lg bg-obsidian-800 p-3 text-sm leading-6">
                  <b className="mr-2 text-amberforge-400">콤프 분석</b>
                  {matchup(b)}
                </p>
                <h3 className="text-sm font-bold">
                  처치 기록{" "}
                  <span className="ml-2 text-xs font-normal text-slate-400">
                    길드 전체
                  </span>
                </h3>
                <ol className="divide-y divide-obsidian-800 text-xs">
                  {b.events.map(([time, killer, victim, fame], idx) => (
                    <li
                      key={`${time}-${killer}-${victim}-${idx}`}
                      className="flex items-center gap-2 py-3 tabular-nums"
                    >
                      <time className="text-slate-400">{time}</time>
                      <span
                        className={
                          b.allies.includes(killer)
                            ? "text-jade-400"
                            : "text-crimson-400"
                        }
                      >
                        {killer}
                      </span>
                      <Swords size={14} aria-label="처치" />
                      <span>{victim}</span>
                      <span className="ml-auto text-slate-400">
                        +{fame.toLocaleString("ko-KR")}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <Link className="hover:underline" href={profilePath}>
                    {player} · {b.weapon}
                  </Link>
                  <Link
                    className="inline-flex items-center gap-2 font-bold text-amberforge-400"
                    href={profilePath + "/coach?battle=" + b.id}
                  >
                    이 전투로 코칭 받기 <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
