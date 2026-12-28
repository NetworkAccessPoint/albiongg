"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BattleLog } from "./battle-log";
import { Bookmarks } from "./bookmarks";
import Link from "next/link";
import {
  ArrowRight,
  Search,
  Swords,
  Globe2,
  ChevronDown,
  ScrollText,
} from "lucide-react";
import type { CharacterSearchHit } from "@/lib/albion/types";

interface CharacterSearchPanelProps {
  initialFixtures: CharacterSearchHit[];
}

export function CharacterSearchPanel({
  initialFixtures,
}: CharacterSearchPanelProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("asia");
  const [results, setResults] = useState<CharacterSearchHit[]>(initialFixtures);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    const name = query.trim();
    if (!name) {
      setError("캐릭터 이름을 입력해 주세요.");
      return;
    }
    const lowered = name.toLowerCase();
    const matchesFixture = initialFixtures.some(
      (hit) =>
        (region === "all" || region === hit.region) &&
        [hit.name, hit.guildName].some((value) =>
          value?.toLowerCase().includes(lowered),
        ),
    );
    if (!matchesFixture) {
      router.push("/live?" + new URLSearchParams({ q: name, region }));
      return;
    }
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
        requestAnimationFrame(() =>
          document
            .getElementById("profiles")
            ?.scrollIntoView({ block: "center" }),
        );
      }
    } catch {
      setError("검색 요청을 처리하는 중 네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="frontier">
        <div className="hero-copy">
          <p className="kicker">Albion Online</p>
          <h1>
            알비온 <span>전투 기록실</span>
          </h1>
          <p className="subtitle">
            캐릭터 전적부터 길드별 전투 조합까지 한눈에 살펴보세요.
          </p>
          <form onSubmit={handleSearch} className="search-bar character-search">
            <div className="server-select">
              <Globe2 size={17} />
              <ChevronDown size={14} />
              <select
                aria-label="리전 선택"
                id="region-select"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              >
                <option value="all">전체 서버</option>
                <option value="asia">아시아</option>
                <option value="americas">아메리카</option>
                <option value="europe">유럽</option>
              </select>
            </div>
            <input
              aria-label="정확한 캐릭터 이름"
              id="character-search-input"
              required
              maxLength={64}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="캐릭터 이름을 입력하세요"
            />
            <button
              aria-label="캐릭터 검색"
              type="submit"
              disabled={loading}
              className="btn-forge"
            >
              <Search size={19} />
              <span>{loading ? "검색 중" : "검색"}</span>
            </button>
          </form>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <Link
              href="/builds"
              className="inline-flex items-center gap-2 text-sm font-semibold text-amberforge-300 hover:underline"
            >
              <ScrollText size={16} />
              콘텐츠별 추천 빌드
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/battles"
              className="inline-flex items-center gap-2 text-sm font-semibold text-amberforge-300 hover:underline"
            >
              <Swords size={16} />
              전투 ID로 조회
              <ArrowRight size={15} />
            </Link>
          </div>
          {error && (
            <p role="alert" className="text-crimson-400">
              {error}
            </p>
          )}
        </div>
      </section>
      <div className="mt-8">
        <Bookmarks />
      </div>
      <div className={hasSearched ? "ledger" : "ledger ledger-single"}>
        <BattleLog />
        {hasSearched && (
          <aside id="profiles">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <ScrollText className="text-amberforge-400" size={21} />
              캐릭터 검색 결과
            </h2>
            {!results.length && (
              <p className="panel-surface p-6">일치하는 캐릭터가 없습니다.</p>
            )}
            {results.map((hit) => {
              const url = `/characters/${hit.region}/${encodeURIComponent(hit.name)}`;
              return (
                <article key={url} className="parchment">
                  <span className="seal">
                    {hit.isFixture ? "예시 캐릭터" : "캐릭터"}
                  </span>
                  <h3>{hit.name}</h3>
                  <p>{hit.guildName ?? "무소속"}</p>
                  <p>
                    데이터 ·{" "}
                    {
                      {
                        fresh: "최신",
                        partial: "일부 제한",
                        stale: "갱신 필요",
                        unknown: "미확인",
                      }[hit.freshnessState]
                    }
                  </p>
                  <p className="mt-3 text-sm font-semibold">
                    {hit.primaryWeapon?.split(" (")[0] ?? "무기 미확인"} ·{" "}
                    {
                      { asia: "아시아", americas: "아메리카", europe: "유럽" }[
                        hit.region
                      ]
                    }
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-4 text-sm font-bold">
                    <Link
                      href={url}
                      data-testid={`character-result-${hit.name}`}
                      className="red-button"
                    >
                      프로필 보기
                    </Link>
                    <Link
                      href={url + "/coach"}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      코칭 받기 <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </aside>
        )}
      </div>
    </>
  );
}
