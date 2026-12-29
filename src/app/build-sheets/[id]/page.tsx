import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  GitBranch,
  History,
  Sparkles,
} from "lucide-react";
import { BuildSheetFeedbackPanel } from "@/components/build-sheet-feedback-panel";
import { RecommendationView } from "@/components/recommendation-view";
import { getBuildSheetDetail } from "@/lib/build-sheets/service";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  active: { label: "활성 (active)", className: "badge-jade" },
  draft: { label: "초안 (draft)", className: "badge-slate" },
  superseded: { label: "이전 버전 (superseded)", className: "badge-amber" },
  archived: { label: "보관됨 (archived)", className: "badge-slate" },
};

export default async function BuildSheetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sheet = await getBuildSheetDetail(id);
  if (!sheet) {
    notFound();
  }

  const statusInfo = STATUS_BADGE[sheet.status] ?? {
    label: sheet.status,
    className: "badge-slate",
  };

  const profileHref = `/characters/${sheet.character.region}/${encodeURIComponent(sheet.character.name)}`;
  const analysisHref = `${profileHref}#analysis`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="panel-surface p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <Link
              href={profileHref}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amberforge-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{sheet.character.name} 캐릭터 프로필</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-amberforge-500/15 px-2 py-0.5 font-mono text-sm font-bold text-amberforge-400">
                v{sheet.version}
              </span>
              <h1 className="text-2xl font-extrabold text-slate-50">
                {sheet.title}
              </h1>
              <span className={statusInfo.className}>{statusInfo.label}</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span>
                대상 캐릭터:{" "}
                <strong className="text-slate-200">{sheet.character.name}</strong>{" "}
                ({sheet.character.region})
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                생성:{" "}
                {new Date(sheet.generatedAt).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}
              </span>
              <span className="font-mono text-[11px]">
                데이터: {sheet.sourceDataVersion} · {sheet.patchOrDataVersion}
              </span>
            </div>
          </div>

          <Link
            href={analysisHref}
            className="inline-flex items-center gap-2 rounded-xl border border-amberforge-500/40 bg-amberforge-500/10 px-4 py-2.5 text-xs font-bold text-amberforge-400 transition hover:bg-amberforge-500/20"
          >
            <Sparkles className="h-4 w-4" />
            <span>캐릭터 성향 분석 보기</span>
          </Link>
        </div>
      </section>

      {/* Validated Build Recommendation + Mandatory Evidence */}
      <RecommendationView
        recommendation={sheet.recommendation}
        sourceDataVersion={sheet.sourceDataVersion}
      />

      {/* Feedback & Revision History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <BuildSheetFeedbackPanel
            buildSheetId={sheet.id}
            initialEntries={sheet.feedbackEntries}
          />
        </div>

        <section className="panel-surface space-y-3 p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-amberforge-400" />
            <h2 className="text-base font-bold text-slate-100">
              리비전 히스토리 ({sheet.revisions.length})
            </h2>
          </div>

          <p className="text-xs text-slate-400">
            동일 캐릭터의 빌드 시트 개정 이력입니다. 새 버전을 저장하면 이전
            활성 시트는 <code className="font-mono">superseded</code>로 전환되고{" "}
            <code className="font-mono">previousSheetId</code>로 연결됩니다.
          </p>

          {sheet.previousSheetId && (
            <div className="flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-950/70 px-3 py-2 text-xs text-slate-300">
              <GitBranch className="h-3.5 w-3.5 text-amberforge-400" />
              <span>이전 연결 시트:</span>
              <Link
                href={`/build-sheets/${sheet.previousSheetId}`}
                className="font-mono text-amberforge-400 underline underline-offset-2"
              >
                {sheet.previousSheetId.slice(0, 10)}...
              </Link>
            </div>
          )}

          <ul className="space-y-2">
            {sheet.revisions.map((rev) => {
              const isCurrent = rev.id === sheet.id;
              return (
                <li key={rev.id}>
                  <Link
                    href={`/build-sheets/${rev.id}`}
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs transition ${
                      isCurrent
                        ? "border-amberforge-500/60 bg-amberforge-500/10 text-slate-100"
                        : "border-obsidian-700/80 bg-obsidian-950/60 text-slate-300 hover:border-obsidian-600"
                    }`}
                  >
                    <div>
                      <span className="font-mono font-bold text-amberforge-400">
                        v{rev.version}
                      </span>
                      <span className="ml-2 font-medium">{rev.title}</span>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        상태: {rev.status} ·{" "}
                        {new Date(rev.generatedAt).toLocaleDateString("ko-KR")}
                      </p>
                    </div>
                    {isCurrent && (
                      <span className="badge-amber text-[10px]">현재 보기</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
