"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Layers, X } from "lucide-react";
import type { LiveBattleItem } from "@/lib/albion/live-battles";

const selectionKey = "albiongg:battle-selection";

function formatFame(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export function BattleListTable({
  title,
  selectionScope,
  guild,
  items,
}: {
  title: string;
  selectionScope: string;
  guild?: string;
  items: LiveBattleItem[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<number[]>([]);

  // Direct page jumps submit a form and reload the document.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(selectionKey) ?? "null");
      if (saved?.scope !== selectionScope || !Array.isArray(saved.ids)) {
        sessionStorage.removeItem(selectionKey);
        return;
      }
      const ids: number[] = saved.ids.filter((id: number) => Number.isSafeInteger(id) && id > 0);
      setSelected([...new Set(ids)].slice(0, 5));
    } catch {
      // Page links still share React state when storage is disabled.
    }
  }, [selectionScope]);

  function updateSelection(ids: number[]) {
    setSelected(ids);
    try {
      if (ids.length) sessionStorage.setItem(selectionKey, JSON.stringify({ scope: selectionScope, ids }));
      else sessionStorage.removeItem(selectionKey);
    } catch {
      // Storage is optional.
    }
  }

  function toggle(id: number) {
    if (selected.includes(id)) updateSelection(selected.filter(x => x !== id));
    else if (selected.length < 5) updateSelection([...selected, id]);
  }

  const region = items[0]?.region ?? "asia";

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-slate-100">{title}</h2>
      {items.length > 0 && (
        <div className="sticky top-[57px] z-10 flex min-h-12 flex-wrap items-center gap-3 bg-obsidian-950 px-2 py-1 text-xs lg:top-[71px]">
          <span role="status" className="text-slate-300">
            {selected.length} / 5 선택
          </span>
          {selected.length > 0 && (
            <button
              type="button"
              className="py-2 text-slate-300 underline"
              onClick={() => updateSelection([])}
            >
              선택 해제
            </button>
          )}
          {selected.length >= 2 && (
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/battles?region=${region}&ids=${selected.join(",")}`,
                )
              }
              className="btn-forge inline-flex items-center gap-1.5 ml-auto px-2 py-2 text-xs"
            >
              <Layers size={14} />
              {selected.length}개 합산 분석
            </button>
          )}
          {selected.length > 0 && (
            <div className="flex w-full gap-2 overflow-x-auto pb-1" aria-label="선택한 전투">
              {selected.map(id => (
                <button
                  key={id}
                  type="button"
                  aria-label={`전투 ${id} 선택 해제`}
                  onClick={() => toggle(id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amberforge-500/30 bg-amberforge-500/10 px-2 py-2 font-mono text-amberforge-300 hover:bg-amberforge-500/20"
                >
                  #{id} <X size={14} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <p className="panel-surface p-6 text-sm text-slate-400">
          {guild
            ? "수집된 전투 중 조건에 맞는 기록이 없습니다. 길드 이름과 서버, 기간, 최소 인원을 확인해 주세요."
            : "조건에 해당하는 전투가 없습니다. 최소 인원 필터를 낮추거나 기간을 변경해 보세요."}
        </p>
      ) : (
        <div className="panel-surface battle-list overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-obsidian-700 bg-obsidian-950/80 text-[11px] text-slate-400">
                <th
                  className="w-9 px-3 py-3 text-center"
                  title="멀티배틀 합산 선택 (최대 5개)"
                >
                  합산
                </th>
                <th className="px-4 py-3">시각 (KST)</th>
                <th className="px-4 py-3">참전 길드 · 연합</th>
                <th className="px-4 py-3 text-right">인원</th>
                <th className="px-4 py-3 text-right">킬</th>
                <th className="px-4 py-3 text-right">총 명성</th>
                <th className="px-4 py-3 text-right">분석</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-obsidian-800 tabular-nums">
              {items.map((b) => {
                const checked = selected.includes(b.id);
                return (
                  <tr
                    key={b.id}
                    className={`transition hover:bg-obsidian-900/60 ${
                      checked ? "bg-amberforge-500/10" : ""
                    }`}
                  >
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`전투 ${b.id} 멀티배틀 선택`}
                        checked={checked}
                        disabled={!checked && selected.length >= 5}
                        onChange={() => toggle(b.id)}
                        className="size-5 cursor-pointer disabled:opacity-40 accent-amberforge-500"
                      />
                    </td>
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
                      {guild && <span className="mr-2 text-amberforge-300">{guild}</span>}
                      {b.topGuilds
                        .filter(g => !guild || g.name.trim().toLowerCase() !== guild.toLowerCase())
                        .map((g) =>
                          g.alliance ? `[${g.alliance}] ${g.name}` : g.name,
                        )
                        .join(", ") || (guild ? "" : "대규모 교전")}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-sky-300">
                      {b.playerCount}
                      <span className="lg:hidden">명</span>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-crimson-400">
                      {b.totalKills}
                      <span className="lg:hidden">킬</span>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-amberforge-300">
                      <span className="lg:hidden">명성 </span>
                      {formatFame(b.totalFame)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        aria-label={`전투 ${b.id} 상세`}
                        prefetch={false}
                        href={`/battles?region=${b.region}&id=${b.id}`}
                        className="inline-flex items-center gap-1 font-bold text-amberforge-400 hover:underline"
                      >
                        상세 <ArrowRight size={13} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[11px] text-slate-500">
        페이지를 넘겨도 선택이 유지됩니다. 전투 2~5개를 합산할 수 있습니다.
      </p>
    </section>
  );
}
