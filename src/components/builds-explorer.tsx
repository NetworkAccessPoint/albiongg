"use client";

import { buildLine } from "@/lib/albion/updates";
import { BuildUpdateLinks } from "./build-update-links";
import { usePageReturn } from "./use-page-return";

import { itemSearchText } from "@/lib/albion/item-search";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Wrench,
  BarChart3,
  BookOpen,
  Coins,
  Search,
  Shield,
  Sparkles,
  Swords,
} from "lucide-react";
import {
  BUILD_CONTENT_TABS,
  BUILD_ROLE_FILTERS,
  CURATED_BUILDS,
  type BuildContentCategory,
  type BuildDifficulty,
  type BuildGearSlot,
  type BuildRole,
  type CuratedBuild,
} from "@/lib/albion/build-catalog";
import type { MetaBuildsPayload } from "@/lib/albion/meta-builds";
import { MetaBuildsBoard } from "./meta-builds-board";

const DIFFICULTY_BADGE: Record<BuildDifficulty, string> = {
  입문: "badge-jade",
  중급: "badge-amber",
  상급: "badge-warn",
};

function BuildGearThumb({ item }: { item: BuildGearSlot }) {
  const [failed, setFailed] = useState(false);
  const src =
    item.itemCode && !failed
      ? `https://render.albiononline.com/v1/item/${item.itemCode}.png?size=96`
      : null;

  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-obsidian-700/80 bg-obsidian-950/75 px-2.5 py-2">
      <div className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-obsidian-700 bg-obsidian-900">
        {src ? (
          <Image
            unoptimized
            src={src}
            alt={item.name}
            width={40}
            height={40}
            onError={() => setFailed(true)}
          />
        ) : (
          <Shield className="h-4 w-4 text-amberforge-400/70" />
        )}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-slate-400">{item.slot}</p>
        <p
          className="truncate text-xs font-semibold text-slate-100"
          title={item.name}
        >
          {item.name}
        </p>
      </div>
    </div>
  );
}

const slotKeys = {
  주무기: "w",
  보조무기: "o",
  머리: "h",
  갑옷: "a",
  신발: "s",
  망토: "c",
  음식: "f",
  포션: "p",
} as const;

function guideLink(build: CuratedBuild) {
  const params = new URLSearchParams({ title: build.title });
  for (const key of Object.values(slotKeys)) params.set(key, "");
  for (const item of build.gear)
    params.set(slotKeys[item.slot], item.itemCode ?? "");
  return "/builder?" + params;
}

function BuildCard({ build }: { build: CuratedBuild }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="panel-surface flex flex-col justify-between p-5">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="badge-amber">{build.contentLabel}</span>
              <span className="badge-slate">{build.roleLabel}</span>
              <span className={DIFFICULTY_BADGE[build.difficulty]}>
                난이도: {build.difficulty}
              </span>
            </div>
            <h2 className="pt-1 text-lg font-extrabold text-slate-50">
              {build.title}
            </h2>
            <p className="text-xs text-amberforge-300/90">{build.subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-obsidian-700 bg-obsidian-950 px-2.5 py-1 text-[11px] font-medium text-slate-300">
            <Coins className="h-3.5 w-3.5 text-amberforge-400" />
            {build.budget}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-slate-300">
          {build.summary}
        </p>

        <p className="rounded-lg border border-obsidian-800 bg-obsidian-950/60 px-3 py-2 text-[11px] text-slate-300">
          <strong className="text-amberforge-400">권장 티어:</strong>{" "}
          {build.tierGuide}
        </p>

        <BuildUpdateLinks line={buildLine(build)} />

        {/* Gear Grid */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-400">
              핵심 장비 구성
            </h3>
            <Link
              prefetch={false}
              href={guideLink(build)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amberforge-400/40 bg-amberforge-400/10 px-3 py-2.5 text-xs font-bold text-amberforge-300 hover:bg-amberforge-400/20"
            >
              <Wrench size={15} />
              빌더에서 편집
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {build.gear.map((item) => (
              <BuildGearThumb key={item.slot} item={item} />
            ))}
          </div>
        </div>

        {/* Skills */}
        <div className="rounded-lg border border-obsidian-700/70 bg-obsidian-950/70 p-3 text-xs text-slate-200">
          <p className="mb-2 text-[11px] font-semibold text-slate-400">
            추천 스킬 세팅
          </p>
          <div className="space-y-1">
            <div>
              <span className="mr-1.5 font-mono font-bold text-amberforge-400">
                Q
              </span>
              {build.skills.q}
            </div>
            <div>
              <span className="mr-1.5 font-mono font-bold text-amberforge-400">
                W
              </span>
              {build.skills.w}
            </div>
            <div>
              <span className="mr-1.5 font-mono font-bold text-amberforge-400">
                E
              </span>
              {build.skills.e}
            </div>
            <div>
              <span className="mr-1.5 font-mono text-slate-400">패시브</span>
              {build.skills.passive}
            </div>
            <div className="border-t border-obsidian-800 pt-1.5 text-[11px] text-slate-300">
              방어구: {build.skills.armor}
            </div>
          </div>
        </div>

        {/* Expandable Tips & Alternatives */}
        <div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs font-semibold text-amberforge-400 hover:underline"
          >
            {expanded
              ? "운영 팁 · 대체 장비 접기 ▲"
              : "운영 팁 · 대체 장비 자세히 보기 ▼"}
          </button>

          {expanded && (
            <div className="mt-3 space-y-3 border-t border-obsidian-800 pt-3">
              <div>
                <h4 className="text-xs font-semibold text-slate-200">
                  실전 운영 팁
                </h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-300">
                  {build.tips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-200">
                  대체 장비 옵션
                </h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-400">
                  {build.alternatives.map((alt, idx) => (
                    <li key={idx}>{alt}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export function BuildsExplorer({
  initialMeta, guideLine,
}: {
  guideLine: string;
  initialMeta: MetaBuildsPayload | null;
}) {
  const [view, setView] = useState<"meta" | "guides">(guideLine ? "guides" : "meta");
  const [content, setContent] = useState<"all" | BuildContentCategory>("all");
  const [role, setRole] = useState<"all" | BuildRole>("all");
  const [line, setLine] = useState(guideLine);
  const [query, setQuery] = useState("");

  usePageReturn("agg:guides", { view, content, role, query, line }, saved => {
    setView(saved.view);
    setContent(saved.content);
    setRole(saved.role);
    setQuery(saved.query);
    setLine(saved.line ?? guideLine);
  });
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: CURATED_BUILDS.length };
    for (const b of CURATED_BUILDS) {
      map[b.content] = (map[b.content] ?? 0) + 1;
    }
    return map;
  }, []);

  const activeTab =
    BUILD_CONTENT_TABS.find((t) => t.id === content) ?? BUILD_CONTENT_TABS[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURATED_BUILDS.filter((b) => {
      if (line && buildLine(b) !== line) return false;
      if (content !== "all" && b.content !== content) return false;
      if (role !== "all" && b.role !== role) return false;
      if (!q) return true;
      const haystack = [
        b.title,
        b.subtitle,
        b.contentLabel,
        b.roleLabel,
        b.summary,
        ...b.gear.map((g) => itemSearchText(g.name.split(" (")[0])),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [content, role, query, line]);

  return (
    <div className="space-y-4">
      <section className="frontier build-banner">
        <h1>빌드 추천</h1>
        <div className="flex flex-wrap items-center gap-4 text-sm font-bold text-amberforge-300">
          <Link
            href="/builder"
            className="inline-flex items-center gap-2 hover:underline"
          >
            <Wrench size={16} />
            빌드 빌더
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 hover:underline"
          >
            <Sparkles size={16} />
            캐릭터 검색
          </Link>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <button
          type="button"
          aria-pressed={view === "meta"}
          onClick={() => setView("meta")}
          className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-1 text-xs sm:px-4 sm:text-sm font-bold transition ${
            view === "meta"
              ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
              : "border-obsidian-700 bg-obsidian-950/70 text-slate-300 hover:border-obsidian-500"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          실시간 메타
          <span className="rounded bg-jade-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-jade-300">
            LIVE
          </span>
        </button>
        <button
          type="button"
          aria-pressed={view === "guides"}
          onClick={() => setView("guides")}
          className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-1 text-xs sm:px-4 sm:text-sm font-bold transition ${
            view === "guides"
              ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
              : "border-obsidian-700 bg-obsidian-950/70 text-slate-300 hover:border-obsidian-500"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          콘텐츠 가이드
          <span className="rounded bg-obsidian-800 px-1.5 py-0.5 text-[10px] text-slate-300">
            {CURATED_BUILDS.length}
          </span>
        </button>
      </div>

      {view === "meta" ? (
        <MetaBuildsBoard initialData={initialMeta} />
      ) : (
        <div className="space-y-5">
          <section className="panel-surface grid grid-cols-2 gap-2 p-3 lg:grid-cols-4">
            <select
              aria-label="콘텐츠"
              value={content}
              onChange={(e) => setContent(e.target.value as typeof content)}
              className="min-h-11 min-w-0 rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 text-sm"
            >
              {BUILD_CONTENT_TABS.map((tab) => (
                <option key={tab.id} value={tab.id}>
                  {tab.label} ({counts[tab.id] ?? 0})
                </option>
              ))}
            </select>
            <select
              aria-label="역할"
              value={role}
              onChange={(e) => setRole(e.target.value as typeof role)}
              className="min-h-11 min-w-0 rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 text-sm"
            >
              {BUILD_ROLE_FILTERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id === "all" ? "전체 역할" : r.label}
                </option>
              ))}
            </select>
            <div className="relative col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="무기·장비·콘텐츠 검색"
                aria-label="빌드 검색"
                className="min-h-11 w-full rounded-lg border border-obsidian-700 bg-obsidian-900 py-2 pl-9 pr-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
              />
            </div>
          </section>

          <p className="text-xs text-slate-400">{activeTab.description}</p>
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
              <Swords className="h-4 w-4 text-amberforge-400" />
              <span role="status">{line && line + " 계열 "}가이드 빌드 {filtered.length}개</span>
              {(line || query || content !== "all" || role !== "all") && (
                <button
                  className="ml-auto py-2 text-xs text-amberforge-300"
                  onClick={() => {
                    setQuery("");
                    setLine("");
                    setRole("all");
                    setContent("all");
                  }}
                >
                  필터 초기화
                </button>
              )}
            </div>

            {filtered.length === 0 ? (
              <div className="panel-surface p-8 text-center text-sm text-slate-400">
                선택한 조건에 맞는 빌드가 없습니다. 필터를 초기화하거나 다른
                키워드로 검색해 보세요.
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {filtered.map((build) => (
                  <BuildCard key={build.id} build={build} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
