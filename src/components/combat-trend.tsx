"use client";

import { useState } from "react";
import type { NormalizedCharacterSnapshot } from "@/lib/albion/types";

const time = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function CombatTrend({ daily, fetchedAt }: {
  daily: NonNullable<NormalizedCharacterSnapshot["trend"]>["daily"];
  fetchedAt: string;
}) {
  const [period, setPeriod] = useState(7);
  const [offset, setOffset] = useState(0);
  const bins = daily.slice(-period);
  const previous = daily.slice(-14, -7);
  const total = (rows: typeof daily, field: "kills" | "deaths") => rows.reduce((sum, row) => sum + row[field], 0);
  const peak = Math.max(...bins.map(day => Math.max(day.kills, day.deaths)));
  const end = (ago: number) => time.format(Date.parse(fetchedAt) - ago * 86400000);
  const summary = (ago: number) => {
    const day = daily[daily.length - 1 - ago];
    return end(ago + 1) + " ~ " + end(ago) + " · " + day.kills + "킬 / " + day.deaths + "데스";
  };
  return (
    <div className="space-y-2 rounded-lg bg-obsidian-950 p-3 text-xs tabular-nums">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-bold">전투 추이</h3>
        <span className="text-jade-400">킬</span>
        <span className="text-crimson-400">데스</span>
        <div className="ml-auto flex" role="group" aria-label="전투 추이 기간">
          {[7, 30].map(days => (
            <button key={days} aria-pressed={period === days} className="rounded-md px-3 py-2 aria-pressed:bg-amberforge-400/15 aria-pressed:text-amberforge-300"
              onClick={() => { setPeriod(days); setOffset(0); }}>{days}일</button>
          ))}
        </div>
      </div>
      {period === 7 && (
        <p className="text-slate-300">
          직전 7일 {total(previous, "kills")}킬 / {total(previous, "deaths")}데스
          {" → "}최근 7일 {total(bins, "kills")}킬 / {total(bins, "deaths")}데스
        </p>
      )}
      {peak ? (
        <>
          <div className="flex h-28 border-b border-obsidian-600">
            {bins.map(({ kills, deaths }, i) => {
              const ago = period - i - 1;
              return (
                <button key={ago} aria-label={summary(ago)} aria-pressed={offset === ago}
                  onFocus={() => setOffset(ago)} onClick={() => setOffset(ago)}
                  className="flex min-w-0 flex-1 items-end justify-center gap-px hover:bg-obsidian-800 aria-pressed:bg-obsidian-800">
                  <span className="w-1/3 max-w-5 bg-jade-400" style={{ height: kills / peak * 100 + "%" }} />
                  <span className="w-1/3 max-w-5 bg-crimson-400" style={{ height: deaths / peak * 100 + "%" }} />
                </button>
              );
            })}
          </div>
          <div className="flex justify-between text-slate-400"><span>{period}일 전</span><span>24시간 단위 · 한국 시간</span><span>조회 시점</span></div>
          <p aria-live="polite">{summary(offset)}</p>
        </>
      ) : <p>최근 {period}일에 조회된 전투 기록이 없습니다.</p>}
    </div>
  );
}
