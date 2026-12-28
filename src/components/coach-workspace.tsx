"use client";

import { battleGoal, matchup, type battles } from "@/lib/albion/battles";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Bot,
  Send,
  Sparkles,
} from "lucide-react";
import { RecommendationView } from "@/components/recommendation-view";
import type { AiBuildRecommendation } from "@/lib/ai/schemas";
import type { CharacterProfileBundle } from "@/lib/albion/character-service";
import type { CoachTurnResponse } from "@/lib/coach/coach-service";

interface CoachWorkspaceProps {
  battle?: (typeof battles)[number];
  profile: CharacterProfileBundle;
  aiProviderMode: string;
}

const TARGET_CONTENT_OPTIONS = [
  "미스트 (솔로)",
  "소규모 로밍 (2~5인)",
  "스태틱 던전 (솔로/그룹)",
  "오염된 던전 (1v1)",
  "아발론 로드",
  "ZvZ / 길드 대규모 전투",
  "헬게이트 (2v2 / 5v5)",
  "솔로 오픈월드 파밍",
  "미스트 솔로 및 소규모 로밍 겸용",
];

export function CoachWorkspace({
  profile,
  aiProviderMode,
  battle,
}: CoachWorkspaceProps) {
  const router = useRouter();
  const { character, analysis, snapshot, preferenceProfile } = profile;

  const [targetContent, setTargetContent] = useState(
    battle
      ? TARGET_CONTENT_OPTIONS[1]
      : (preferenceProfile?.targetContent ?? "미스트 솔로 및 소규모 로밍 겸용"),
  );
  const [partyPreference, setPartyPreference] = useState<
    "solo" | "duo" | "small_scale" | "zvz" | "flexible"
  >(
    battle
      ? "small_scale"
      : ((preferenceProfile?.partyPreference as
          | "solo"
          | "duo"
          | "small_scale"
          | "zvz"
          | "flexible"
          | undefined) ?? "solo"),
  );
  const [comfortLevel, setComfortLevel] = useState<
    "beginner" | "intermediate" | "advanced"
  >(
    (preferenceProfile?.comfortLevel as
      | "beginner"
      | "intermediate"
      | "advanced"
      | undefined) ?? "intermediate",
  );
  const [desiredPlaystyle, setDesiredPlaystyle] = useState(
    preferenceProfile?.desiredPlaystyle ?? "지속전 안정성 + 추격 마무리",
  );
  const [message, setMessage] = useState(
    battle
      ? battleGoal(battle)
      : "최근 전투도끼와 곰발바닥을 주로 썼는데, 솔로 미스트와 길드 소규모 로밍에 맞는 빌드를 난이도별로 추천해 주세요.",
  );

  const [conversationId, setConversationId] = useState<string | undefined>(
    undefined,
  );
  const [messages, setMessages] = useState<
    Array<{ id: string; role: string; content: string; createdAt: string }>
  >([]);
  const [recommendation, setRecommendation] =
    useState<AiBuildRecommendation | null>(null);
  const [providerMeta, setProviderMeta] = useState<{
    providerName: string;
    modelName: string;
    sourceDataVersion: string;
  } | null>(null);

  const [sheetTitle, setSheetTitle] = useState(
    battle
      ? `${battle.enemy}전 · ${battle.weapon} 로밍`
      : `${character.name} 도끼 솔로·소규모 빌드 시트`,
  );
  const [submitting, setSubmitting] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCoachSubmit(e: FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          region: character.region,
          characterName: character.name,
          source: character.isFixture ? "fixture" : "live",
          conversationId,
          message: message.trim(),
          confirmedPreferences: {
            targetContent,
            partyPreference,
            comfortLevel,
            desiredPlaystyle: desiredPlaystyle.trim() || undefined,
          },
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: CoachTurnResponse;
        error?: { code: string; message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(
          json.error?.message ?? "AI 코치 추천 생성 중 오류가 발생했습니다.",
        );
        return;
      }

      setConversationId(json.data.conversationId);
      setMessages(json.data.messages);
      setRecommendation(json.data.recommendation);
      setProviderMeta({
        providerName: json.data.providerName,
        modelName: json.data.modelName,
        sourceDataVersion: json.data.sourceDataVersion,
      });
    } catch {
      setError("코칭 요청 중 네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveBuildSheet() {
    if (!recommendation) return;
    setSavingSheet(true);
    setError(null);

    try {
      const res = await fetch("/api/build-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: character.id,
          conversationId,
          title: sheetTitle.trim() || `${character.name} 빌드 시트`,
          status: "active",
          sourceDataVersion:
            providerMeta?.sourceDataVersion ?? snapshot.sourceVersion,
          recommendation,
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: { id: string };
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? "빌드 시트 저장에 실패했습니다.");
        return;
      }

      router.push(`/build-sheets/${json.data.id}`);
    } catch {
      setError("빌드 시트 저장 중 네트워크 오류가 발생했습니다.");
    } finally {
      setSavingSheet(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href={`/characters/${character.region}/${encodeURIComponent(character.name)}${character.isFixture ? "" : "?source=live"}`}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amberforge-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{character.name} 프로필로 돌아가기</span>
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-50">
            AI 빌드 코칭 — {character.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="badge-amber">
            AI 코치: {aiProviderMode === "fake" ? "데모" : "실시간 AI"}
          </span>
          <span className="badge-slate">
            분석 신뢰도 {analysis.confidence.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Character Context Panel */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="panel-surface space-y-3 p-4">
            <h2 className="text-sm font-bold text-slate-100">
              캐릭터 요약
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              {analysis.summaryKo}
            </p>

            <div className="space-y-1.5 border-t border-obsidian-800 pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">길드</span>
                <span className="text-slate-200">
                  {character.guild?.name ?? "무소속"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">주력 무기</span>
                <span className="text-slate-200">
                  {analysis.preferredWeapons[0]?.weaponName ?? "미확인"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">보조 무기</span>
                <span className="text-slate-200">
                  {analysis.preferredWeapons[1]?.weaponName ?? "없음"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">데이터 출처</span>
                <span className="text-slate-300">
                  {character.isFixture ? "예시 샘플" : "알비온 공식 API"}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amberforge-500/35 bg-amberforge-500/5 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amberforge-400">
              <AlertTriangle className="h-4 w-4" />
              <span>참고 사항 (미수집 데이터)</span>
            </div>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-300">
              {analysis.missingDataWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Guided Intake + Conversation */}
        <section className="space-y-5 order-first lg:order-none lg:col-span-8">
          {battle && (
            <div className="panel-surface p-4 text-sm leading-6">
              <b className="text-amberforge-400">
                {battle.enemy}전 · 콤프 분석
              </b>
              <p>{matchup(battle)}</p>
              {aiProviderMode === "fake" && (
                <p className="text-xs text-slate-400">
                  데모 코치는 미리 준비한 도끼 빌드를 보여줍니다.
                </p>
              )}
            </div>
          )}
          <form
            onSubmit={handleCoachSubmit}
            className="panel-surface space-y-4 p-5"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amberforge-400" />
              <h2 className="text-sm font-bold text-slate-100">
                1단계: 목표 및 플레이 성향 입력
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="target-content"
                  className="block text-xs font-medium text-slate-400"
                >
                  목표 콘텐츠
                </label>
                <select
                  id="target-content"
                  value={targetContent}
                  onChange={(e) => setTargetContent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 focus:border-amberforge-500 focus:outline-none"
                >
                  {TARGET_CONTENT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="party-preference"
                  className="block text-xs font-medium text-slate-400"
                >
                  파티 규모 선호
                </label>
                <select
                  id="party-preference"
                  value={partyPreference}
                  onChange={(e) =>
                    setPartyPreference(
                      e.target.value as
                        | "solo"
                        | "duo"
                        | "small_scale"
                        | "zvz"
                        | "flexible",
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 focus:border-amberforge-500 focus:outline-none"
                >
                  <option value="solo">솔로 중심</option>
                  <option value="duo">듀오</option>
                  <option value="small_scale">소규모 로밍 (2~5인)</option>
                  <option value="zvz">대규모 (ZvZ)</option>
                  <option value="flexible">유연하게 병행</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="comfort-level"
                  className="block text-xs font-medium text-slate-400"
                >
                  조작 난이도 / 숙련도
                </label>
                <select
                  id="comfort-level"
                  value={comfortLevel}
                  onChange={(e) =>
                    setComfortLevel(
                      e.target.value as
                        | "beginner"
                        | "intermediate"
                        | "advanced",
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 focus:border-amberforge-500 focus:outline-none"
                >
                  <option value="beginner">입문 (안정적 조작 선호)</option>
                  <option value="intermediate">중급 (균형형)</option>
                  <option value="advanced">상급 (고기동·퍼지 적극 활용)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="desired-playstyle"
                  className="block text-xs font-medium text-slate-400"
                >
                  원하는 플레이스타일
                </label>
                <input
                  id="desired-playstyle"
                  type="text"
                  value={desiredPlaystyle}
                  onChange={(e) => setDesiredPlaystyle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 focus:border-amberforge-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="coach-goal-input"
                className="block text-xs font-medium text-slate-400"
              >
                코치에게 전달할 목표 / 질문
              </label>
              <textarea
                id="coach-goal-input"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="예: 솔로 미스트와 길드 소규모 로밍에 맞는 도끼 빌드를 추천해 주세요."
                className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amberforge-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                선택한 조건은 다음 추천에도 사용됩니다.
              </p>
              <button
                type="submit"
                disabled={submitting}
                data-testid="submit-coach-goal"
                className="btn-forge px-4 py-2.5 text-sm"
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? "추천 생성 중..." : "빌드 추천 받기"}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="rounded-lg border border-crimson-500/40 bg-crimson-500/10 px-4 py-3 text-sm text-crimson-400">
              {error}
            </div>
          )}

          {/* Conversation Log */}
          {messages.length > 0 && (
            <div className="panel-surface space-y-2.5 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <Bot className="h-4 w-4 text-amberforge-400" />
                <span>대화 기록 ({messages.length}개 메시지)</span>
                {providerMeta && (
                  <span className="ml-auto font-mono text-[11px] text-slate-500">
                    {providerMeta.providerName} · {providerMeta.modelName}
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "border border-obsidian-700 bg-obsidian-950 text-slate-200"
                        : "border border-amberforge-500/25 bg-amberforge-500/5 text-slate-100"
                    }`}
                  >
                    <span className="mr-2 font-semibold text-amberforge-400">
                      {m.role === "user" ? "나" : "AI 코치"}
                    </span>
                    {m.content}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Schema-Validated Recommendation + Save as Build Sheet */}
      {recommendation && (
        <section className="space-y-5 border-t border-obsidian-800 pt-6">
          <div className="panel-surface flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <label
                htmlFor="build-sheet-title"
                className="block text-xs font-semibold text-amberforge-400"
              >
                2단계: 버전형 빌드 시트로 저장
              </label>
              <input
                id="build-sheet-title"
                type="text"
                value={sheetTitle}
                onChange={(e) => setSheetTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100 focus:border-amberforge-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleSaveBuildSheet}
              disabled={savingSheet}
              data-testid="save-build-sheet-button"
              className="btn-jade px-5 py-3 text-sm"
            >
              <BookmarkPlus className="h-4 w-4" />
              <span>{savingSheet ? "저장 중..." : "빌드 시트로 저장"}</span>
            </button>
          </div>

          <RecommendationView
            recommendation={recommendation}
            sourceDataVersion={
              providerMeta?.sourceDataVersion ?? snapshot.sourceVersion
            }
          />
        </section>
      )}
    </div>
  );
}
