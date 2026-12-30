"use client";

import dynamic from "next/dynamic";
const PortalSearch=dynamic(()=>import("./portal-search"));
import { usePageReturn } from "./use-page-return";

import { Suspense, useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bookmarks } from "./bookmarks";
import Link from "next/link";
import {
  ArrowRight,
  Search,
  LoaderCircle,
  Swords,
  Globe2,
  ChevronDown,
  ScrollText,
} from "lucide-react";
import type { CharacterSearchHit } from "@/lib/albion/types";

interface CharacterSearchPanelProps {
  region: string;
  initialFixtures: CharacterSearchHit[];
}

export function CharacterSearchForm({
  initialName = "",
  initialRegion = "asia",
  onFixtureSearch,
}: {
  initialName?: string;
  initialRegion?: string;
  onFixtureSearch?: (name: string, region: string) => boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialName);
  const [region, setRegion] = useState(initialRegion);
  const [previousRegion,setPreviousRegion]=useState(initialRegion);
  if(previousRegion!==initialRegion){
    setPreviousRegion(initialRegion);
    setRegion(initialRegion);
  }
  const [error, setError] = useState<string | null>(null);
  usePageReturn("agg:search", { query, region }, saved => {
    setQuery(saved.query);
    setRegion(saved.region);
  });
  const [busy, startTransition] = useTransition();

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields=new FormData(e.currentTarget);
    const name=String(fields.get("q")??"").trim();
    const region=String(fields.get("region")??initialRegion);
    if (!name) {
      setError("캐릭터 이름을 입력해 주세요.");
      return;
    }
    if (busy) return;
    setError(null);
    if (onFixtureSearch?.(name, region)) return;
    startTransition(() =>
      router.push("/live?" + new URLSearchParams({ q: name, region })),
    );
  }

  return (
    <>
      <form
        role="search"
        aria-busy={busy}
        onSubmit={handleSearch}
        className="search-bar character-search"
      >
        <div className="server-select">
          <Globe2 size={17} />
          <ChevronDown size={14} />
          <select
            aria-label="리전 선택"
            name="region" id="region-select"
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
          name="q" id="character-search-input"
          required
          maxLength={64}
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={onFixtureSearch?"캐릭터·길드·아이템·몬스터·지역":"캐릭터 이름"}
        />
        <button
          aria-label="캐릭터 검색"
          type="submit"
          disabled={busy}
          className="btn-forge"
        >
          {busy ? (
            <LoaderCircle className="animate-spin" size={19} />
          ) : (
            <Search size={19} />
          )}
          <span>{busy ? "검색 중" : "검색"}</span>
        </button>
      </form>
      {onFixtureSearch && query.trim() && !busy && <Suspense fallback={null}><PortalSearch name={query.trim()} region={region}/></Suspense>}
      {error && (
        <p role="alert" className="text-crimson-400">
          {error}
        </p>
      )}
    </>
  );
}

export function CharacterSearchPanel({
  region, initialFixtures,
}: CharacterSearchPanelProps) {
  const [recent,setRecent]=useState<{name:string,server:string}[]>([]);
  const key="agg:recent";
  useEffect(()=>{
    try {
      const list=JSON.parse(localStorage.getItem(key)??"[]");
      if(Array.isArray(list))setRecent(list.filter(x=>typeof x?.name==="string" && ["asia","americas","europe","all"].includes(x.server)).slice(0,6));
    } catch {}
  },[]);
  function save(list:typeof recent){
    setRecent(list);
    try { localStorage.setItem(key,JSON.stringify(list)); } catch {}
  }
  const [results, setResults] = useState<CharacterSearchHit[]>([]);

  usePageReturn("agg:examples", { results }, saved => {
    setResults(saved.results);
  });
  function searchFixture(name: string, region: string) {
    save([{name,server:region},...recent.filter(x=>x.server!==region||x.name.toLowerCase()!==name.toLowerCase())].slice(0,6));
    const lowered = name.toLowerCase();
    const matches = initialFixtures.filter(
      (hit) =>
        (region === "all" || region === hit.region) &&
        [hit.name, hit.guildName].some((value) =>
          value?.toLowerCase().includes(lowered),
        ),
    );
    if (!matches.length) return false;
    setResults(matches);
    requestAnimationFrame(() =>
      document.getElementById("profiles")?.scrollIntoView({ block: "center" }),
    );
    return true;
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
          <CharacterSearchForm initialRegion={region} onFixtureSearch={searchFixture} />
          {recent.length>0 && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400">최근 검색</span>
            {recent.map(({name,server})=><Link prefetch={false} key={server+":"+name} className="badge-slate max-w-full break-all" href={"/live?"+new URLSearchParams({region:server,q:name})}>{name} · {({asia:"아시아",americas:"아메리카",europe:"유럽"} as Record<string,string>)[server]??"전체"}</Link>)}
            <button className="p-2 text-slate-400 underline" onClick={()=>save([])}>검색 기록 삭제</button>
          </div>}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              href={"/builds?region="+region}
              className="inline-flex items-center gap-2 text-sm font-semibold text-amberforge-300 hover:underline"
            >
              <ScrollText size={16} />
              콘텐츠별 추천 빌드
              <ArrowRight size={15} />
            </Link>
            <Link
              href={"/battles?region="+region}
              className="inline-flex items-center gap-2 text-sm font-semibold text-amberforge-300 hover:underline"
            >
              <Swords size={16} />
              길드·전투 검색
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
      <div className="mt-8">
        <Bookmarks />
      </div>
      {results.length > 0 && (
        <div className="ledger ledger-single">
          <aside id="profiles">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <ScrollText className="text-amberforge-400" size={21} />
              캐릭터 검색 결과
            </h2>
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
                      href={url + "#analysis"}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      성향 분석 <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </aside>
        </div>
      )}
    </>
  );
}
