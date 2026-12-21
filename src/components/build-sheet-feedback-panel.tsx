"use client";

import { useState, type FormEvent } from "react";
import { ThumbsDown, ThumbsUp, MessageSquarePlus } from "lucide-react";

interface FeedbackEntry {
  id: string;
  helpful: boolean;
  reasonTag: string | null;
  comment: string | null;
  createdAt: string;
}

interface BuildSheetFeedbackPanelProps {
  buildSheetId: string;
  initialEntries: FeedbackEntry[];
}

export function BuildSheetFeedbackPanel({
  buildSheetId,
  initialEntries,
}: BuildSheetFeedbackPanelProps) {
  const [entries, setEntries] = useState<FeedbackEntry[]>(initialEntries);
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [reasonTag, setReasonTag] = useState("운영 설명이 명확함");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (helpful === null) {
      setError("도움됨 또는 아쉬움을 먼저 선택해 주세요.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSavedNotice(null);

    try {
      const res = await fetch(`/api/build-sheets/${buildSheetId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          helpful,
          reasonTag: reasonTag.trim() || undefined,
          comment: comment.trim() || undefined,
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: FeedbackEntry;
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? "피드백 저장 중 오류가 발생했습니다.");
        return;
      }

      setEntries((prev) => [json.data!, ...prev]);
      setComment("");
      setSavedNotice("피드백이 저장되었습니다.");
    } catch {
      setError("피드백 저장 중 네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel-surface space-y-4 p-5">
      <div className="flex items-center gap-2">
        <MessageSquarePlus className="h-5 w-5 text-amberforge-400" />
        <h2 className="text-base font-bold text-slate-100">
          빌드 시트 피드백 ({entries.length})
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setHelpful(true)}
            data-testid="feedback-helpful-btn"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
              helpful === true
                ? "border-jade-500 bg-jade-500/20 text-jade-400"
                : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-jade-500/50"
            }`}
          >
            <ThumbsUp className="h-4 w-4" />
            <span>도움됨</span>
          </button>

          <button
            type="button"
            onClick={() => setHelpful(false)}
            data-testid="feedback-not-helpful-btn"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
              helpful === false
                ? "border-crimson-500 bg-crimson-500/20 text-crimson-400"
                : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-crimson-500/50"
            }`}
          >
            <ThumbsDown className="h-4 w-4" />
            <span>아쉬움</span>
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="feedback-tag"
              className="block text-xs text-slate-400"
            >
              태그
            </label>
            <select
              id="feedback-tag"
              value={reasonTag}
              onChange={(e) => setReasonTag(e.target.value)}
              className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100"
            >
              <option value="운영 설명이 명확함">운영 설명이 명확함</option>
              <option value="난이도 구분이 실전적임">난이도 구분이 실전적임</option>
              <option value="다른 무기 대안이 필요함">다른 무기 대안이 필요함</option>
              <option value="상성 경고가 부족함">상성 경고가 부족함</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="feedback-comment"
              className="block text-xs text-slate-400"
            >
              한 줄 메모 (선택)
            </label>
            <input
              id="feedback-comment"
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="실전 적용 후기나 보완할 점을 남겨주세요."
              className="mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            data-testid="submit-feedback-btn"
            className="rounded-lg bg-amberforge-500 px-4 py-2 text-xs font-bold text-obsidian-950 transition hover:bg-amberforge-400 disabled:opacity-60"
          >
            {submitting ? "저장 중..." : "피드백 저장"}
          </button>
          {savedNotice && (
            <span className="text-xs text-jade-400">{savedNotice}</span>
          )}
          {error && <span className="text-xs text-crimson-400">{error}</span>}
        </div>
      </form>

      {entries.length > 0 && (
        <ul
          className="space-y-2 border-t border-obsidian-800 pt-4"
          data-testid="feedback-list"
        >
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-lg border border-obsidian-700/70 bg-obsidian-950/70 px-3.5 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={entry.helpful ? "badge-jade" : "badge-warn"}
                >
                  {entry.helpful ? "도움됨" : "아쉬움"}
                </span>
                {entry.reasonTag && (
                  <span className="badge-slate">{entry.reasonTag}</span>
                )}
                <span className="ml-auto text-[11px] text-slate-500">
                  {new Date(entry.createdAt).toLocaleString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}
                </span>
              </div>
              {entry.comment && (
                <p className="mt-1.5 text-slate-300">{entry.comment}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
