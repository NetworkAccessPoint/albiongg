"use client";

import { useState } from "react";
import { Sparkles, RefreshCw } from "lucide-react";
import type { AiCharacterReport } from "@/app/api/characters/ai-analyze/route";
import type { AlbionRegion } from "@/lib/albion/types";

interface LifetimeBreakdown {
  pveTotal?: number;
  pveRoyal?: number;
  pveOutlands?: number;
  pveAvalon?: number;
  pveMists?: number;
  pveHellgate?: number;
  pveCorrupted?: number;
  gatheringTotal?: number;
  craftingTotal?: number;
  farmingFame?: number;
  fishingFame?: number;
}

interface WeaponCount {
  weapon: string;
  count: number;
}

function fmtFame(n: number | undefined): string {
  if (!n || n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export function CharacterAiReport({
  region,
  name,
  fixture,
  sampledEvents,
  fameRatio,
  lifetime,
  topKilledWeapons,
  topDiedToWeapons,
  initialReport = null,
  initialGeneratedAt = null,
  initialModel = null,
}: {
  region: AlbionRegion;
  name: string;
  fixture: boolean;
  sampledEvents: number;
  fameRatio: number | null;
  lifetime: LifetimeBreakdown;
  topKilledWeapons: WeaponCount[];
  topDiedToWeapons: WeaponCount[];
  initialReport?: AiCharacterReport | null;
  initialGeneratedAt?: string | null;
  initialModel?: string | null;
}) {
  const [report, setReport] = useState<AiCharacterReport | null>(initialReport);
  const [model, setModel] = useState<string | null>(initialModel);
  const [generatedAt, setGeneratedAt] = useState(initialGeneratedAt);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const summary = report ? [report.title, report.summary, ...(report.comparison ? [report.comparison] : []),
    ...report.insights.map(item => item.observation), report.limits].join("\n") : "";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function runAiAnalysis(force = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/characters/ai-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ region, name, force }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { report: AiCharacterReport; model: string; cachedAt?: string };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? "AI 심층 분석을 불러오지 못했습니다.");
      } else {
        if (report && model !== "summary" && json.data.model === "summary") {
          setError("새 분석을 생성하지 못해 기존 분석을 유지합니다.");
          return;
        }
        setGeneratedAt(json.data.cachedAt ?? null);
        setCopyState("idle");
        setReport(json.data.report);
        setModel(json.data.model);
      }
    } catch {
      setError("네트워크 오류로 AI 심층 분석에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }

  const pveParts = [
    { label: "아웃랜드", val: lifetime.pveOutlands ?? 0 },
    { label: "아발론 로드", val: lifetime.pveAvalon ?? 0 },
    { label: "미스트", val: lifetime.pveMists ?? 0 },
    { label: "헬게이트", val: lifetime.pveHellgate ?? 0 },
    { label: "로얄 대륙", val: lifetime.pveRoyal ?? 0 },
    { label: "오염된 던전", val: lifetime.pveCorrupted ?? 0 },
  ].filter((p) => p.val > 0);
  const maxPvePart = Math.max(1, ...pveParts.map((p) => p.val));

  const lifeActivities = [
    { label: "제작 명성", val: lifetime.craftingTotal ?? 0 },
    { label: "농사 명성", val: lifetime.farmingFame ?? 0 },
    { label: "채집 명성", val: lifetime.gatheringTotal ?? 0 },
    { label: "낚시 명성", val: lifetime.fishingFame ?? 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Deep Lifetime Stats Breakdown */}
      {(pveParts.length > 0 || (lifetime.craftingTotal ?? 0) > 0) && (
        <section className="grid gap-5 lg:grid-cols-2">
          {/* PvE Breakdown */}
          <div className="panel-surface space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-100">
                누적 PvE 콘텐츠 분포 (공식 통계)
              </h2>
              <span className="badge-amber tabular-nums">
                총 {fmtFame(lifetime.pveTotal)}
              </span>
            </div>
            <div className="space-y-2.5">
              {pveParts.map((p) => (
                <div key={p.label} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-300">{p.label}</span>
                    <span className="font-bold text-slate-100 tabular-nums">
                      {fmtFame(p.val)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-obsidian-800">
                    <div
                      className="h-full rounded-full bg-amberforge-400"
                      style={{
                        width: `${Math.max(4, (p.val / maxPvePart) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Economy & PvP Matchup Summary */}
          <div className="panel-surface space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-100">
                생활 · 경제 명성 및 최근 상성 표본
              </h2>
              {fameRatio !== null && (
                <span className="badge-slate tabular-nums">
                  킬/데스 명성비 {fameRatio.toFixed(2)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {lifeActivities.map((a) => (
                <div
                  key={a.label}
                  className="rounded-lg border border-obsidian-800 bg-obsidian-950/70 p-2.5"
                >
                  <p className="text-[11px] text-slate-400">{a.label}</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-100 tabular-nums">
                    {fmtFame(a.val)}
                  </p>
                </div>
              ))}
            </div>

            {(topKilledWeapons.length > 0 || topDiedToWeapons.length > 0) && (
              <div className="grid gap-3 border-t border-obsidian-800 pt-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-jade-400">
                    최근 자주 처치한 무기 ({sampledEvents}건 표본)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {topKilledWeapons.map((w) => (
                      <span
                        key={w.weapon}
                        className="rounded-md border border-jade-500/30 bg-jade-500/10 px-2 py-0.5 text-[11px] text-jade-300"
                      >
                        {w.weapon} ×{w.count}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-crimson-400">
                    최근 자주 당한 무기
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {topDiedToWeapons.map((w) => (
                      <span
                        key={w.weapon}
                        className="rounded-md border border-crimson-500/30 bg-crimson-500/10 px-2 py-0.5 text-[11px] text-crimson-300"
                      >
                        {w.weapon} ×{w.count}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="panel-surface space-y-4 border-amberforge-500/30 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-slate-50">{fixture ? "예시 플레이 성향" : "AI 플레이 성향 분석"}</h2>
            <p className="mt-1 text-xs text-slate-400">
              {fixture ? "예시 캐릭터의 플레이 패턴을 아래에서 확인하세요." :
                "이름과 길드를 제외한 공개 교전·무기·명성 통계를 바탕으로 플레이 패턴을 분석합니다."}
            </p>
          </div>
          {!fixture && <button type="button" onClick={() => void runAiAnalysis(Boolean(report))}
            disabled={loading} className="btn-forge inline-flex items-center gap-2 px-4 py-2.5 text-xs">
            {loading ? <RefreshCw className="animate-spin" size={16}/> : <Sparkles size={16}/>}
            {loading ? "분석 중…" : report ? "다시 분석" : "AI 분석 시작"}
          </button>}
        </div>
        {error && <p role="alert">{error}</p>}
        {report && <div aria-live="polite" className="space-y-3 text-sm">
          <h3 className="font-bold text-amberforge-300">{report.title}</h3>
          {generatedAt && <p className="text-xs text-slate-400">
            분석 시각 {new Date(generatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} (한국 시간) · 최대 24시간 보관
          </p>}
          <p>{report.summary}</p>
          {report.comparison && <p className="rounded-lg bg-obsidian-950 p-3 text-sm text-amberforge-200">{report.comparison}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {report.insights.map((item, i) => (
              <div key={i} className="rounded-xl bg-obsidian-950/70 p-4">
                <strong>{model === "summary" ? { combat: "교전 규모", activity: "활동 기록", equipment: "관측 장비", economy: "누적 명성" }[item.evidence] : item.topic}</strong>
                <p className="mt-2 text-slate-300">{item.observation}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400">{report.limits}</p>
          <button type="button" className="min-h-10 text-amberforge-300" onClick={async () => {
            try {
              await navigator.clipboard.writeText(summary);
              setCopyState("copied");
            } catch {
              setCopyState("manual");
            }
          }}>{copyState === "copied" ? "복사 완료" : "분석 결과 복사"}</button>
          {copyState === "manual" && <textarea readOnly aria-label="직접 복사할 분석 결과"
            rows={6} value={summary} onFocus={e => e.target.select()}
            className="w-full rounded bg-obsidian-950 p-3 text-sm" />}
        </div>}
      </section>
    </div>
  );
}
