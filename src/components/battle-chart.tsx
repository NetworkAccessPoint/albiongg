"use client";
import { useState } from "react";
import { timeBuckets, type Feed, type Team } from "@/lib/albion/comparison";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
});
export function BattleChart({ feed, guild }: { feed: Feed; guild: Team }) {
  const bins = timeBuckets(feed, guild.key);
  const [choice, setChoice] = useState<number>();
  if (!bins.length) return null;
  const peak = bins.reduce((best, bin) =>
    bin.events.length > best.events.length ? bin : best,
  );
  const active = bins.find((b) => b.start === choice) ?? peak;
  const max = Math.max(1, ...bins.flatMap((b) => [b.kills, b.deaths]));
  return (
    <section className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4 sm:p-6">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-bold">{guild.name} · 교전 흐름</h3>
        <p className="space-x-3 text-xs">
          <span className="text-jade-400">● 처치</span>
          <span className="text-crimson-400">● 사망</span>
        </p>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        전체 상대 기준 · {(active.end - active.start) / 60000}분 단위 · 막대를
        선택해 기록을 확인하세요.
      </p>
      <div className="my-4 overflow-x-auto">
        <div className="flex gap-1" style={{ minWidth: bins.length * 24 }}>
          {bins.map((bin) => {
            const label =
              clock.format(bin.start) +
              " ~ " +
              clock.format(bin.end) +
              " · " +
              bin.kills +
              "킬 " +
              bin.deaths +
              "데스";
            return (
              <button
                type="button"
                key={bin.start}
                aria-pressed={active === bin}
                aria-label={label}
                title={label}
                onClick={() => setChoice(bin.start)}
                className="flex min-w-0 flex-1 flex-col items-center rounded bg-obsidian-900 text-[11px] hover:bg-obsidian-800 aria-pressed:bg-amberforge-500/15 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-amberforge-400"
              >
                <span className="flex h-24 w-full flex-col items-center justify-end border-b border-slate-600 text-jade-400">
                  {bin.kills || ""}
                  <span
                    className="w-2/3 max-w-10 rounded-t bg-jade-500"
                    style={{ height: (bin.kills / max) * 70 + "%" }}
                  />
                </span>
                <span className="flex h-24 w-full flex-col items-center text-crimson-400">
                  <span
                    className="w-2/3 max-w-10 rounded-b bg-crimson-500"
                    style={{ height: (bin.deaths / max) * 70 + "%" }}
                  />
                  {bin.deaths || ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex justify-between text-xs text-slate-400">
        <span>{clock.format(bins[0].start)}</span>
        <span>한국 시간</span>
        <span>{clock.format(bins[bins.length - 1].end)}</span>
      </div>
      <div className="mt-4 rounded-lg bg-obsidian-900 p-3" aria-live="polite">
        <p className="mb-2 text-sm font-bold">
          {clock.format(active.start)} ~ {clock.format(active.end)} ·{" "}
          {active.kills}킬 {active.deaths}데스{" "}
          {active === peak && peak.events.length > 0 && (
            <span className="badge-amber">최다 교전</span>
          )}
        </p>
        {!active.events.length && (
          <p className="text-xs text-slate-400">
            이 구간에 확인된 처치·사망이 없습니다.
          </p>
        )}
        <div className="max-h-52 overflow-y-auto">
          {active.events
            .slice()
            .reverse()
            .map((e) => (
              <div
                key={e.id}
                className="flex items-center gap-3 border-t border-obsidian-700 py-2 text-xs"
              >
                <time className="shrink-0 text-slate-400">{e.time}</time>
                <span
                  className={
                    e.from === guild.key ? "text-jade-400" : "text-crimson-400"
                  }
                >
                  {e.killer} → {e.victim}
                </span>
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}
