import { ItemIcon } from "@/components/item-icon";
import type { ItemSlot } from "@/lib/albion/item-glyph";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ShieldAlert,
  Swords,
} from "lucide-react";
import type { AiBuildRecommendation } from "@/lib/ai/schemas";

const DIFFICULTY_LABEL: Record<string, { label: string; className: string }> = {
  beginner: { label: "입문~초중급", className: "badge-jade" },
  intermediate: { label: "중급", className: "badge-amber" },
  advanced: { label: "중상급", className: "badge-warn" },
};

const EVIDENCE_SOURCE_LABEL: Record<string, string> = {
  character_analysis: "캐릭터 분석 신호",
  game_knowledge: "게임 지식 레코드",
  user_preference: "확인된 사용자 선호",
};

interface RecommendationViewProps {
  recommendation: AiBuildRecommendation;
  sourceDataVersion?: string;
}

export function RecommendationView({
  recommendation,
  sourceDataVersion,
}: RecommendationViewProps) {
  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <section className="panel-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-amberforge-400">
              플레이어 아키타입
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-100">
              {recommendation.player_archetype}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-amber">
              추천 신뢰도 {recommendation.confidence.toFixed(2)}
            </span>
            <span className="badge-slate">
              기준 버전: {recommendation.patch_or_data_version}
            </span>
            {sourceDataVersion && (
              <span className="badge-slate">스냅샷: {sourceDataVersion}</span>
            )}
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          {recommendation.summary}
        </p>

        <div className="mt-4">
          <h3 className="text-xs font-semibold text-slate-400">반영된 목표</h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-300">
            {recommendation.goals.map((goal, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amberforge-400" />
                <span>{goal}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Recommended Builds */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Swords className="h-5 w-5 text-amberforge-400" />
          <h3 className="text-base font-bold text-slate-100">
            추천 빌드 ({recommendation.recommended_builds.length}안)
          </h3>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {recommendation.recommended_builds.map((build, idx) => {
            const diff = DIFFICULTY_LABEL[build.learning_difficulty] ?? {
              label: build.learning_difficulty,
              className: "badge-slate",
            };

            return (
              <article
                key={`${build.title}-${idx}`}
                className="panel-surface flex flex-col justify-between p-5"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-slate-400">
                        추천 빌드 #{idx + 1} · {build.intended_content}
                      </span>
                      <h4 className="mt-0.5 text-base font-bold text-slate-100">
                        {build.title}
                      </h4>
                    </div>
                    <span className={diff.className}>
                      난이도: {diff.label}
                    </span>
                  </div>

                  {/* Equipment Slots */}
                  <div>
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      장비 슬롯
                    </h5>
                    <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      {(
                        [
                          ["weapon", "주무기", build.weapon],
                          ["offhand", "보조무기", build.offhand],
                          ["head", "머리", build.head],
                          ["chest", "갑옷", build.chest],
                          ["shoes", "신발", build.shoes],
                          ["cape", "망토", build.cape],
                          ["food", "음식", build.food],
                          ["potion", "포션", build.potion],
                        ] satisfies Array<[ItemSlot, string, string]>
                      ).map(([slot, slotLabel, itemName]) => (
                        <div
                          key={slot}
                          className="flex items-center gap-2.5 rounded-lg border border-obsidian-700/70 bg-obsidian-950/70 px-2.5 py-2"
                        >
                          <ItemIcon slot={slot} itemName={itemName} />
                          <div className="min-w-0">
                            <dt className="text-[11px] text-slate-400">
                              {slotLabel}
                            </dt>
                            <dd className="mt-0.5 font-medium text-slate-100">
                              {itemName}
                            </dd>
                          </div>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {/* Skills */}
                  <div>
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      스킬 세팅
                    </h5>
                    <div className="mt-2 grid grid-cols-1 gap-1.5 rounded-lg border border-obsidian-700/70 bg-obsidian-950/60 p-3 text-xs text-slate-200">
                      <div>
                        <span className="font-mono text-amberforge-400">Q</span>{" "}
                        {build.skills.q}
                      </div>
                      <div>
                        <span className="font-mono text-amberforge-400">W</span>{" "}
                        {build.skills.w}
                      </div>
                      <div>
                        <span className="font-mono text-amberforge-400">E</span>{" "}
                        {build.skills.e}
                      </div>
                      <div>
                        <span className="font-mono text-slate-400">패시브</span>{" "}
                        {build.skills.passive}
                      </div>
                      <div className="border-t border-obsidian-800 pt-1.5 text-slate-300">
                        머리: {build.skills.head} · 갑옷: {build.skills.chest} ·
                        신발: {build.skills.shoes}
                      </div>
                    </div>
                  </div>

                  {/* Playstyle Notes */}
                  <div>
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      운영 포인트
                    </h5>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-300">
                      {build.playstyle_notes.map((note, nIdx) => (
                        <li key={nIdx}>{note}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Alternatives */}
                  <div>
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      대체 장비 옵션
                    </h5>
                    <ul className="mt-1.5 space-y-1.5 text-xs">
                      {build.alternatives.map((alt, aIdx) => (
                        <li
                          key={aIdx}
                          className="rounded-lg border border-obsidian-800 bg-obsidian-950/50 px-3 py-2 text-slate-300"
                        >
                          <span className="font-semibold text-amberforge-400">
                            [{alt.slot}] {alt.option}
                          </span>
                          <span className="ml-1.5 text-slate-400">
                            — {alt.reason}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Matchup Warnings */}
                  <div className="rounded-lg border border-crimson-500/30 bg-crimson-500/5 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-crimson-400">
                      <ShieldAlert className="h-4 w-4" />
                      <span>상성 및 주의사항</span>
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-300">
                      {build.matchup_warnings.map((warn, wIdx) => (
                        <li key={wIdx}>{warn}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Mandatory Evidence Block */}
      <section
        className="panel-surface p-5"
        data-testid="recommendation-evidence-block"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-amberforge-400" />
          <h3 className="text-base font-bold text-slate-100">
            근거 및 출처 ({recommendation.evidence.length}건)
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          모든 추천 항목은 캐릭터 분석 신호, 게임 지식 레코드, 확인된 사용자
          선호에 근거합니다.
        </p>

        <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {recommendation.evidence.map((ev, idx) => (
            <li
              key={`${ev.ref_id}-${idx}`}
              className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/70 p-3 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge-slate">
                  {EVIDENCE_SOURCE_LABEL[ev.source_type] ?? ev.source_type}
                </span>
                <code className="font-mono text-[11px] text-amberforge-400">
                  {ev.ref_id}
                </code>
              </div>
              <p className="mt-2 leading-relaxed text-slate-300">{ev.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Missing Data & Safety Notes */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-amberforge-500/30 bg-amberforge-500/5 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-amberforge-400">
            <AlertTriangle className="h-4 w-4" />
            <span>데이터 부족 및 불확실성 안내</span>
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-300">
            {recommendation.missing_data.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-obsidian-700 bg-obsidian-900/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <ShieldAlert className="h-4 w-4 text-slate-400" />
            <span>안전 및 검증 메모</span>
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-400">
            {recommendation.safety_notes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
