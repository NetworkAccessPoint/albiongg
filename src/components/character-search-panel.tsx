"use client";

import { ItemIcon } from "@/components/item-icon";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Search, Users } from "lucide-react";
import type { CharacterSearchHit } from "@/lib/albion/types";

interface CharacterSearchPanelProps {
  initialFixtures: CharacterSearchHit[];
}

const REGION_LABEL: Record<string, string> = {
  asia: "아시아 (Asia)",
  americas: "아메리카 (Americas)",
  europe: "유럽 (Europe)",
};

const FRESHNESS_LABEL: Record<string, string> = {
  fresh: "최신",
  partial: "일부 누락",
  stale: "갱신 필요",
  unknown: "미확인",
};

export function CharacterSearchPanel({
  initialFixtures,
}: CharacterSearchPanelProps) {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("all");
  const [results, setResults] = useState<CharacterSearchHit[]>(initialFixtures);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (region !== "all") params.set("region", region);

      const res = await fetch(`/api/characters/search?${params.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: { results: CharacterSearchHit[] };
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? "캐릭터 검색 중 오류가 발생했습니다.");
        setResults([]);
      } else {
        setResults(json.data.results);
        setHasSearched(true);
      }
    } catch {
      setError("검색 요청을 처리하는 중 네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSearch}
        className="panel-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
      >
        <div className="sm:w-44">
          <label htmlFor="region-select" className="sr-only">
            리전 선택
          </label>
          <select
            id="region-select"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2.5 text-sm text-slate-100 focus:border-amberforge-500 focus:outline-none"
          >
            <option value="all">전체 리전</option>
            <option value="asia">아시아 (Asia)</option>
            <option value="americas">아메리카 (Americas)</option>
            <option value="europe">유럽 (Europe)</option>
          </select>
        </div>

        <div className="relative flex-1">
          <label htmlFor="character-search-input" className="sr-only">
            캐릭터 또는 길드 이름
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="character-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="캐릭터 이름을 입력하세요 (예: KaelenVane)"
            className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amberforge-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-forge px-5 py-2.5 text-sm"
        >
          <span>{loading ? "검색 중..." : "캐릭터 검색"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-crimson-500/40 bg-crimson-500/10 px-4 py-3 text-sm text-crimson-400">
          {error}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            {hasSearched
              ? `검색 결과 ${results.length}건`
              : "로컬 픽스처 캐릭터 목록 (외부 알비온 API 미연동 v1)"}
          </span>
          <span className="badge-slate">Fixture Mode</span>
        </div>

        {results.length === 0 ? (
          <div className="panel-surface p-6 text-center text-sm text-slate-400">
            일치하는 캐릭터가 없습니다. 현재 로컬 픽스처 모드에서는 가상 캐릭터{" "}
            <button
              type="button"
              onClick={() => setQuery("KaelenVane")}
              className="font-semibold text-amberforge-400 underline underline-offset-2"
            >
              KaelenVane
            </button>
            을(를) 검색할 수 있습니다.
          </div>
        ) : (
          <div className="grid gap-3">
            {results.map((hit) => (
              <Link
                key={`${hit.region}-${hit.externalId}`}
                href={`/characters/${hit.region}/${encodeURIComponent(hit.name)}`}
                data-testid={`character-result-${hit.name}`}
                className="panel-surface group flex flex-col justify-between gap-3 p-4 transition hover:border-amberforge-500/50 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-100 group-hover:text-amberforge-400">
                      {hit.name}
                    </span>
                    <span className="badge-slate">
                      {REGION_LABEL[hit.region] ?? hit.region}
                    </span>
                    {hit.isFixture && (
                      <span className="badge-amber">가상 픽스처</span>
                    )}
                    <span className="badge-slate">
                      신선도: {FRESHNESS_LABEL[hit.freshnessState] ?? hit.freshnessState}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {hit.guildName
                        ? `${hit.guildName}${hit.allianceTag ? ` [${hit.allianceTag}]` : ""}`
                        : "무소속"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ItemIcon
                        slot="weapon"
                        itemName={hit.primaryWeapon}
                        size="sm"
                      />
                      주력 무기: {hit.primaryWeapon ?? "미확인"}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {hit.sourceVersion}
                    </span>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 text-sm font-medium text-amberforge-400">
                  <span>프로필 보기</span>
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
