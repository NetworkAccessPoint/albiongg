"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Eye,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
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
  coachHref,
  sampledEvents,
  fameRatio,
  lifetime,
  topKilledWeapons,
  topDiedToWeapons,
  initialReport = null,
  initialModel = null,
}: {
  region: AlbionRegion;
  name: string;
  coachHref: string;
  sampledEvents: number;
  fameRatio: number | null;
  lifetime: LifetimeBreakdown;
  topKilledWeapons: WeaponCount[];
  topDiedToWeapons: WeaponCount[];
  initialReport?: AiCharacterReport | null;
  initialModel?: string | null;
}) {
  const [report, setReport] = useState<AiCharacterReport | null>(initialReport);
  const [model, setModel] = useState<string | null>(initialModel);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCopySummary() {
    if (!report) return;
    const text = [
      `[AlbionGG AI 평판 리포트 — ${name}]`,
      `유형: ${report.archetype_title} (${report.overall_grade})`,
      report.public_tags?.length ? `태그: ${report.public_tags.join(" ")}` : "",
      report.ally_perspective ? `• 아군이 보는 나: ${report.ally_perspective}` : "",
      report.enemy_perspective ? `• 적이 보는 나: ${report.enemy_perspective}` : "",
      report.blind_spot ? `• 내가 모르는 숨은 특징: ${report.blind_spot}` : "",
      `${window.location.origin}/characters/${region}/${encodeURIComponent(name)}`,
    ]
      .filter(Boolean)
      .join("\n");
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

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
        data?: { report: AiCharacterReport; model: string };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? "AI 심층 분석을 불러오지 못했습니다.");
      } else {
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

      {/* AI Deep Character Intelligence Panel */}
      <section className="panel-surface space-y-4 border-amberforge-500/30 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-amberforge-400" />
              <h2 className="text-base font-extrabold text-slate-50">
                AI 심층 캐릭터 인텔리전스 분석
              </h2>
              <span className="badge-amber">DeepSeek AI</span>
            </div>
            <p className="text-xs text-slate-400">
              누적 PvE·제작·채집 통계와 최근 최대 100+건의 PvP 교전·상성 데이터를
              종합해 AI가 강점·약점·성장 로드맵을 진단합니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void runAiAnalysis(Boolean(report))}
            disabled={loading}
            className="btn-forge inline-flex items-center gap-2 px-4 py-2.5 text-xs"
          >
            {loading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {loading
              ? "AI가 전적 심층 분석 중..."
              : report
                ? "AI 분석 다시 실행"
                : "AI 심층 분석 실행"}
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-crimson-500/40 bg-crimson-500/10 p-3 text-xs text-crimson-300"
          >
            {error}
          </p>
        )}

        {report && (
          <div className="space-y-4 border-t border-obsidian-800 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amberforge-500/30 bg-amberforge-500/10 p-4">
              <div>
                <span className="text-[11px] font-semibold text-amberforge-300">
                  AI 진단 플레이어 유형 · {report.overall_grade}
                </span>
                <h3 className="mt-0.5 text-lg font-extrabold text-slate-50">
                  {report.archetype_title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {model && (
                  <span className="font-mono text-[11px] text-slate-400">
                    {model}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1 rounded-lg border border-amberforge-500/40 bg-obsidian-950/80 px-2.5 py-1 text-[11px] font-semibold text-amberforge-300 hover:bg-amberforge-500/20"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "평판 카드 복사됨!" : "평판 카드 복사"}
                </button>
              </div>
              {report.public_tags && report.public_tags.length > 0 && (
                <div className="flex w-full flex-wrap gap-1.5 pt-1">
                  {report.public_tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="rounded-full border border-amberforge-400/40 bg-obsidian-950/80 px-2.5 py-0.5 text-[11px] font-bold text-amberforge-300"
                    >
                      {tag.startsWith("#") ? tag : `#${tag}`}
                    </span>
                  ))}
                </div>
              )}
              <p className="w-full text-xs leading-relaxed text-slate-200">
                {report.executive_summary}
              </p>
            </div>

            {/* How Others See Me (남들이 보는 나) */}
            {(report.ally_perspective ||
              report.enemy_perspective ||
              report.blind_spot) && (
              <div className="space-y-3 rounded-xl border border-sky-500/30 bg-sky-500/5 p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                  <Eye className="h-4 w-4" />
                  남들이 보는 {name} — 외부 시선 리포트
                </h4>
                <div className="grid gap-3 md:grid-cols-3">
                  {report.ally_perspective && (
                    <div className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/75 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-jade-400">
                        <Users className="h-3.5 w-3.5" />
                        아군 · 길드원이 보는 나
                      </p>
                      <p className="mt-1.5 leading-relaxed text-slate-200">
                        {report.ally_perspective}
                      </p>
                    </div>
                  )}
                  {report.enemy_perspective && (
                    <div className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/75 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-crimson-400">
                        <Shield className="h-3.5 w-3.5" />
                        적 · 상대방이 보는 나
                      </p>
                      <p className="mt-1.5 leading-relaxed text-slate-200">
                        {report.enemy_perspective}
                      </p>
                    </div>
                  )}
                  {report.blind_spot && (
                    <div className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/75 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-amberforge-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        본인은 잘 모르는 숨은 특징
                      </p>
                      <p className="mt-1.5 leading-relaxed text-slate-200">
                        {report.blind_spot}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-jade-500/30 bg-jade-500/5 p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-bold text-jade-400">
                  <CheckCircle2 className="h-4 w-4" />
                  핵심 강점
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                  {report.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-crimson-500/30 bg-crimson-500/5 p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-bold text-crimson-400">
                  <AlertTriangle className="h-4 w-4" />
                  약점 및 개선 포인트
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                  {report.weaknesses.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-obsidian-700 bg-obsidian-950/70 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-bold text-amberforge-400">
                <Swords className="h-4 w-4" />
                PvP 상성 및 교전 패턴 조언
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {report.pvp_matchup_insight}
              </p>
            </div>

            <div className="space-y-2.5">
              <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <Compass className="h-4 w-4 text-amberforge-400" />
                맞춤 성장 로드맵
              </h4>
              <div className="grid gap-3 md:grid-cols-3">
                {report.growth_roadmap.map((step, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-obsidian-700 bg-obsidian-950/70 p-3.5 text-xs"
                  >
                    <p className="font-bold text-amberforge-300">
                      {i + 1}. {step.title}
                    </p>
                    <p className="mt-1.5 leading-relaxed text-slate-200">
                      {step.action}
                    </p>
                    <p className="mt-2 text-[11px] text-jade-400">
                      기대 효과: {step.impact}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-obsidian-800 pt-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-slate-400">
                  추천 다음 무기/빌드:
                </span>
                {report.recommended_next_weapons.map((w, i) => (
                  <span key={i} className="badge-amber">
                    {w}
                  </span>
                ))}
              </div>
              <Link
                href={coachHref}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amberforge-400 hover:underline"
              >
                이 분석을 바탕으로 AI 빌드 코칭 이어가기
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
