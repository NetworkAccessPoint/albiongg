"use client";

import { MetaGearStats } from "./meta-gear-stats";
import { BuildUpdateLinks } from "./build-update-links";
import { usePageReturn } from "./use-page-return";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BarChart3,
  ChevronDown,
  Globe2,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Swords,
  Trophy,
  Wrench,
} from "lucide-react";
import type {
  MetaBuildsPayload,
  MetaBuildStat,
  MetaIpBracket,
  MetaScale,
  MetaSortKey,
  MetaViewMode,
  WeaponMatchupStat,
} from "@/lib/albion/meta-builds";
import type { AlbionRegion } from "@/lib/albion/types";

const REGION_OPTIONS: Array<{ id: AlbionRegion; label: string }> = [
  { id: "asia", label: "아시아" },
  { id: "europe", label: "유럽" },
  { id: "americas", label: "아메리카" },
];

const SCALE_OPTIONS: Array<{ id: MetaScale; label: string; hint: string }> = [
  { id: "all", label: "전체 교전", hint: "모든 PvP 킬보드 표본" },
  { id: "solo", label: "1v1 솔로", hint: "미스트·오염된 던전·1:1 교전" },
  { id: "small_scale", label: "소규모 (2~7인)", hint: "로밍·아발론·헬게이트" },
  { id: "zvz", label: "대규모 ZvZ (8인+)", hint: "길드전·영토전·대규모 한타" },
];

const IP_OPTIONS: Array<{ id: MetaIpBracket; label: string }> = [
  { id: "all", label: "전체 IP" },
  { id: "low", label: "저티어 (<1100)" },
  { id: "mid", label: "중티어 (1100~1300)" },
  { id: "high", label: "고티어 (1300+)" },
];

const SORT_OPTIONS: Array<{ id: MetaSortKey; label: string }> = [
  { id: "score", label: "추천순 (킬 비율+표본)" },
  { id: "matches", label: "표본 많은 순" },
  { id: "winRate", label: "킬 비율 높은 순" },
  { id: "avgIp", label: "평균 IP 높은 순" },
  { id: "avgFame", label: "평균 킬 명성 순" },
];

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function SlotIcon({
  slot,
  item,
}: {
  slot: string;
  item: { code: string; iconCode: string; label: string } | null;
}) {
  const [failed, setFailed] = useState(false);

  if (!item) {
    return (
      <div
        title={`${slot}: 없음`}
        className="grid aspect-square w-full max-w-11 shrink-0 lg:size-11 place-items-center rounded-lg border border-obsidian-800 bg-obsidian-950/50 text-[10px] text-slate-600"
      >
        —
      </div>
    );
  }

  return (
    <div
      title={`${slot}: ${item.label}`}
      className="group relative grid aspect-square w-full max-w-11 shrink-0 lg:size-11 place-items-center overflow-hidden rounded-lg border border-obsidian-700 bg-obsidian-950 transition hover:border-amberforge-400"
    >
      {!failed ? (
        <Image
          unoptimized
          src={`https://render.albiononline.com/v1/item/${item.iconCode}.png?size=96`}
          alt={item.label}
          width={44}
          height={44}
          onError={() => setFailed(true)}
        />
      ) : (
        <Shield className="h-4 w-4 text-amberforge-400/70" />
      )}
    </div>
  );
}

function MatchupList({
  title,
  tone,
  items,
}: {
  title: string;
  tone: "good" | "bad";
  items: WeaponMatchupStat[];
}) {
  return (
    <div className="rounded-lg border border-obsidian-800 bg-obsidian-950/70 p-3">
      <p
        className={`mb-2 text-xs font-bold ${
          tone === "good" ? "text-jade-400" : "text-crimson-400"
        }`}
      >
        {title}
      </p>
      {items.length === 0 ? (
        <p className="text-[11px] text-slate-500">
          충분한 상성 표본(2건 이상)이 아직 쌓이지 않았습니다.
        </p>
      ) : (
        <div className="space-y-1.5">
          {items.map((m) => (
            <div
              key={m.opponentWeaponCode}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="flex items-center gap-2 truncate text-slate-200">
                <Image
                  unoptimized
                  src={`https://render.albiononline.com/v1/item/${m.opponentIconCode}.png?size=48`}
                  alt={m.opponentWeaponName}
                  width={22}
                  height={22}
                  className="rounded border border-obsidian-700 bg-obsidian-900"
                />
                <span className="truncate">vs {m.opponentWeaponName}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                <b
                  className={
                    tone === "good" ? "text-jade-400" : "text-crimson-400"
                  }
                >
                  {m.winRate.toFixed(0)}%
                </b>{" "}
                <span className="text-[11px] text-slate-400">
                  ({m.wins}킬 {m.losses}데스)
                </span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function buildBuilderHref(item: MetaBuildStat, region: AlbionRegion): string {
  const params = new URLSearchParams({
    region,
    o: "",
    h: "",
    a: "",
    s: "",
    c: "",
    f: "",
    p: "",
  });
  params.set("w", item.equipment.mainHand.code);
  if (item.equipment.offHand) params.set("o", item.equipment.offHand.code);
  if (item.equipment.head) params.set("h", item.equipment.head.code);
  if (item.equipment.armor) params.set("a", item.equipment.armor.code);
  if (item.equipment.shoes) params.set("s", item.equipment.shoes.code);
  if (item.equipment.cape) params.set("c", item.equipment.cape.code);
  params.set("title", `${item.weaponName} 메타 세팅`);
  return `/builder?${params.toString()}`;
}

function MetaRow({
  item,
  rank,
  region,
}: {
  item: MetaBuildStat;
  rank: number;
  region: AlbionRegion;
}) {
  const [open, setOpen] = useState(false);

  const wrColor =
    item.winRate >= 60
      ? "text-jade-400"
      : item.winRate >= 45
        ? "text-amberforge-400"
        : "text-crimson-400";
  const barColor =
    item.winRate >= 60
      ? "bg-jade-400"
      : item.winRate >= 45
        ? "bg-amberforge-400"
        : "bg-crimson-400";

  const gearList = [
    item.equipment.offHand?.label,
    item.equipment.head?.label,
    item.equipment.armor?.label,
    item.equipment.shoes?.label,
    item.equipment.cape?.label,
  ].filter(Boolean);

  return (
    <article className="border-t border-obsidian-800">
      <div
        onClick={() => setOpen((v) => !v)}
        role="button"
        aria-expanded={open}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        className="grid grid-cols-3 cursor-pointer items-center gap-2.5 p-3 lg:gap-4 lg:px-4 lg:py-3.5 transition hover:bg-obsidian-900/60 lg:grid-cols-[44px_minmax(0,1.4fr)_136px_102px_88px_92px_24px]"
      >
        {/* Rank */}
        <div className="col-span-2 flex items-center gap-2 lg:col-span-1 lg:justify-center">
          <span
            className={`inline-flex size-7 items-center justify-center rounded-md text-xs font-extrabold tabular-nums ${
              rank <= 3
                ? "border border-amberforge-500/40 bg-amberforge-500/20 text-amberforge-300"
                : "bg-obsidian-900 text-slate-400"
            }`}
          >
            {rank}
          </span>
          <span className="text-xs font-semibold text-slate-400 lg:hidden">
            {item.weaponLine}
          </span>
        </div>

        {/* Equipment Icons + Names */}
        <div className="col-span-full min-w-0 space-y-2 lg:col-span-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-50">
              {item.weaponName}
            </h3>
            <span className="badge-slate hidden text-[10px] lg:inline-flex">
              {item.weaponLine}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1 lg:flex lg:flex-wrap lg:gap-1.5">
            <SlotIcon slot="주무기" item={item.equipment.mainHand} />
            <SlotIcon slot="보조무기" item={item.equipment.offHand} />
            <SlotIcon slot="머리" item={item.equipment.head} />
            <SlotIcon slot="갑옷" item={item.equipment.armor} />
            <SlotIcon slot="신발" item={item.equipment.shoes} />
            <SlotIcon slot="망토" item={item.equipment.cape} />
          </div>
          {gearList.length > 0 && (
            <p
              className="truncate text-[11px] text-slate-400"
              title={gearList.join(" · ")}
            >
              {gearList.join(" · ")}
            </p>
          )}
        </div>

        {/* Win Rate */}
        <div className="col-span-full space-y-1 lg:col-span-1">
          <div className="flex items-baseline justify-between gap-2 lg:justify-start">
            <span className="text-[11px] text-slate-400 lg:hidden">킬 비율</span>
            <span
              className={`text-base font-extrabold tabular-nums ${wrColor}`}
            >
              {item.winRate.toFixed(1)}%
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {item.kills}킬 {item.deaths}데스
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-obsidian-800">
            <div
              className={`h-full rounded-full ${barColor}`}
              style={{ width: `${Math.min(100, Math.max(4, item.winRate))}%` }}
            />
          </div>
        </div>

        {/* Matches / Pick Rate */}
        <div className="lg:text-right">
          <span className="text-[11px] text-slate-400 lg:hidden">
            표본 / 관측 비중
          </span>
          <div>
            <p className="text-sm font-bold text-slate-100 tabular-nums">
              {item.matches}건 · <span className={item.matches < 10 ? "text-amberforge-300" : "text-slate-400"}>{item.sampleLabel}</span>
            </p>
            <p className="text-[11px] text-slate-400 tabular-nums">
              관측 비중 {item.pickRate.toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Avg IP */}
        <div className="lg:text-right">
          <span className="text-[11px] text-slate-400 lg:hidden">평균 IP</span>
          <div>
            <p className="text-sm font-bold text-amberforge-300 tabular-nums">
              {item.avgIp ? item.avgIp.toLocaleString("ko-KR") : "—"}
            </p>
            <p className="hidden text-[11px] text-slate-500 lg:block">
              평균 IP
            </p>
          </div>
        </div>

        {/* Avg Kill Fame */}
        <div className="lg:text-right">
          <span className="text-[11px] text-slate-400 lg:hidden">
            평균 킬 명성
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-200 tabular-nums">
              {item.avgKillFame > 0
                ? `+${formatCompact(item.avgKillFame)}`
                : "—"}
            </p>
            <p className="hidden text-[11px] text-slate-500 lg:block">
              킬 명성
            </p>
          </div>
        </div>

        {/* Expand Arrow */}
        <div className="max-lg:col-start-3 max-lg:row-start-1 flex items-center justify-end gap-1 text-xs text-amberforge-300">
          <span className="lg:hidden">{open ? "접기" : "상성·편집"}</span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition ${
              open ? "rotate-180 text-amberforge-400" : ""
            }`}
          />
        </div>
      </div>

      {/* Expanded Matchups + Actions */}
      {open && (
        <div className="space-y-3 border-t border-obsidian-800/70 bg-obsidian-950/60 px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Swords className="h-3.5 w-3.5 text-amberforge-400" />
              {item.weaponName} 실전 무기 상성표
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={buildBuilderHref(item, region)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amberforge-500/40 bg-amberforge-500/10 px-3 py-1.5 text-xs font-semibold text-amberforge-300 hover:bg-amberforge-500/20"
              >
                <Wrench className="h-3.5 w-3.5" />
                빌더에서 편집
              </Link>
            </div>
          </div>
          <BuildUpdateLinks line={item.weaponLine} />
          <div className="grid gap-3 sm:grid-cols-2">
            <MatchupList
              title="유리한 상성 (킬 비율 55%+)"
              tone="good"
              items={item.bestMatchups}
            />
            <MatchupList
              title="주의할 카운터 (킬 비율 45% 이하)"
              tone="bad"
              items={item.worstMatchups}
            />
          </div>
        </div>
      )}
    </article>
  );
}

export function MetaBuildsBoard({
  initialData,
}: {
  initialData: MetaBuildsPayload | null;
}) {
  const [region, setRegion] = useState<AlbionRegion>(
    initialData?.region ?? "asia",
  );
  const [scale, setScale] = useState<MetaScale>(initialData?.scale ?? "all");
  const [mode, setMode] = useState<MetaViewMode>(initialData?.mode ?? "weapon");
  const [ipBracket, setIpBracket] = useState<MetaIpBracket>(
    initialData?.ipBracket ?? "all",
  );
  const [data, setData] = useState<MetaBuildsPayload | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState(false);
  const [weaponLine, setWeaponLine] = useState("all");
  const [sortKey, setSortKey] = useState<MetaSortKey>("score");
  const [query, setQuery] = useState("");

  const [page, setPage] = useState(1);
  usePageReturn("agg:meta", { region, scale, mode, ipBracket, filters, weaponLine, sortKey, query, page }, saved => {
    setRegion(saved.region);
    setScale(saved.scale);
    setMode(saved.mode);
    setIpBracket(saved.ipBracket);
    setFilters(saved.filters);
    setWeaponLine(saved.weaponLine);
    setSortKey(saved.sortKey);
    setQuery(saved.query);
    setPage(saved.page);
  });
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!refresh && initialData && region === initialData.region && scale === initialData.scale &&
        mode === initialData.mode && ipBracket === initialData.ipBracket &&
        !query && weaponLine === "all" && sortKey === "score" && page === 1) {
      setData(initialData);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams({ region, scale, mode, ip: ipBracket, line: weaponLine,
      q: query, sort: sortKey, page: String(page) });
    setLoading(true);
    setData(null);
    setError(null);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/meta-builds?" + params, { cache: "no-store", signal: controller.signal });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error();
        if (!controller.signal.aborted) setData(json.data);
      } catch {
        if (!controller.signal.aborted) setError("통계를 불러오지 못했습니다. 새로고침으로 다시 시도하세요.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, query ? 350 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [region, scale, mode, ipBracket, weaponLine, query, sortKey, page, refresh, initialData]);

  const filteredItems = error || loading ? [] : data?.items ?? [];

  const activeScaleInfo =
    SCALE_OPTIONS.find((s) => s.id === scale) ?? SCALE_OPTIONS[0];

  return (
    <div className="space-y-3">
      {/* Top Controls */}
      <section className="panel-surface space-y-2 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <Globe2 className="h-4 w-4 text-amberforge-400" />
              서버
            </span>
            {REGION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => { setPage(1); setRegion(opt.id); }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  region === opt.id
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-obsidian-700 bg-obsidian-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => { setPage(1); setMode("weapon"); }}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  mode === "weapon"
                    ? "bg-amberforge-500 text-obsidian-950"
                    : "text-slate-300 hover:text-slate-100"
                }`}
              >
                무기별 메타
              </button>
              <button
                type="button"
                onClick={() => { setPage(1); setMode("full_build"); }}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  mode === "full_build"
                    ? "bg-amberforge-500 text-obsidian-950"
                    : "text-slate-300 hover:text-slate-100"
                }`}
              >
                풀세트 빌드별
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRefresh(v => v + 1)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-amberforge-400 hover:text-amberforge-300 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              새로고침
            </button>
          </div>
        </div>

        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => { setPage(1); setQuery(e.target.value); }}
            maxLength={80}
            placeholder="무기 또는 방어구 이름 검색"
            aria-label="메타 빌드 검색"
            className="min-h-11 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-1.5 pl-8 pr-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-amberforge-300">
          <button
            type="button"
            aria-expanded={filters}
            aria-controls="meta-filters"
            className="flex min-h-10 items-center gap-2 font-semibold"
            onClick={() => setFilters(!filters)}
          >
            <SlidersHorizontal size={15} />
            상세 필터 · {activeScaleInfo.label} {filters ? "▴" : "▾"}
          </button>
          <button
            className="min-h-10"
            onClick={() => {
              setScale("all");
              setPage(1);
              setWeaponLine("all");
              setIpBracket("all");
              setSortKey("score");
              setQuery("");
            }}
          >
            필터 초기화
          </button>
        </div>
        <div id="meta-filters" hidden={!filters} className="space-y-3">
          {/* Scale Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {SCALE_OPTIONS.map((opt) => {
              const active = scale === opt.id;
              const count = data?.scaleCounts[opt.id];
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => { setPage(1); setScale(opt.id); }}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950/70 text-slate-300 hover:border-obsidian-500"
                  }`}
                >
                  {opt.label}
                  {typeof count === "number" && (
                    <span className="ml-1.5 text-[11px] opacity-75 tabular-nums">
                      {count.toLocaleString("ko-KR")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-obsidian-800 pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="IP 구간 필터"
                value={ipBracket}
                onChange={(e) => { setPage(1); setIpBracket(e.target.value as MetaIpBracket); }}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs text-slate-100 focus:border-amberforge-400 focus:outline-none"
              >
                {IP_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="무기 계열 필터"
                value={weaponLine}
                onChange={(e) => { setPage(1); setWeaponLine(e.target.value); }}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs text-slate-100 focus:border-amberforge-400 focus:outline-none"
              >
                <option value="all">전체 무기 계열</option>
                {(data?.weaponLines ?? []).map((line) => (
                  <option key={line} value={line}>
                    {line}
                  </option>
                ))}
              </select>

              <select
                aria-label="정렬 기준"
                value={sortKey}
                onChange={(e) => { setPage(1); setSortKey(e.target.value as MetaSortKey); }}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs text-slate-100 focus:border-amberforge-400 focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {/* Sample Metadata Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="block">
              <BarChart3 className="mr-1 inline h-3.5 w-3.5 text-amberforge-400" />
              {loading ? "집계 중" : error ? "확인 불가" : data?.windowLabel} · {activeScaleInfo.hint} · 교전{" "}
              <strong className="text-slate-200 tabular-nums">
                {data?.sampledEvents.toLocaleString("ko-KR") ?? 0}건
              </strong>{" "}
              (표본{" "}
              <strong className="text-slate-200 tabular-nums">
                {data?.sampledLoadouts.toLocaleString("ko-KR") ?? 0}건
              </strong>
              )
            </span>
            {!loading && !error && data?.fetchedAt && (
              <span className="tabular-nums">
                최근 교전{" "}
                {new Date(data.fetchedAt).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                  hour12: false,
                })}{" "}
                KST
              </span>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-crimson-500/40 bg-crimson-500/10 p-4 text-sm text-crimson-300"
        >
          {error}
        </div>
      )}

      <p className="text-xs text-slate-400">최근 14일 중 최신 킬보드 최대 8,000건에서 처치자·사망자만 집계합니다. 킬 비율은 킬 ÷ (킬 + 데스)로, 전투 승률과 다릅니다. 같은 이용자의 반복 기록과 다인전이 포함돼 전체 이용자의 사용률을 대표하지 않습니다. IP는 선택한 장비를 착용한 쪽에 적용됩니다. 추천순과 킬 비율순에서는 10건 미만의 표본을 뒤에 표시합니다.</p>
      {data && data.sampledLoadouts > 0 && <MetaGearStats data={data} />}
      {data && !loading && !error && (page > 1 || data.total > 60) && (
        <nav aria-label="추천 페이지" className="flex items-center justify-center gap-4 text-sm">
          <button className="p-2 disabled:opacity-40" disabled={page === 1} onClick={() => setPage(page - 1)}>이전</button>
          {page} / {Math.max(1, Math.ceil(data.total / 60))}
          <button className="p-2 disabled:opacity-40" disabled={page * 60 >= data.total} onClick={() => setPage(page + 1)}>다음</button>
        </nav>
      )}
      <p role="status" className="text-sm font-semibold text-slate-300">
        {loading
          ? "통계 조회 중…"
          : `검색 결과 ${error ? 0 : data?.total ?? 0}개 · ${SORT_OPTIONS.find((o) => o.id === sortKey)?.label}`}
        <span className="ml-2 text-xs font-normal text-slate-400">
          표본 {data?.sampledLoadouts.toLocaleString("ko-KR") ?? 0}건
        </span>
      </p>
      <section className="panel-surface overflow-hidden">
        <div className="hidden items-center gap-4 bg-obsidian-950/90 px-4 py-3 text-[11px] font-semibold text-slate-400 lg:grid lg:grid-cols-[44px_minmax(0,1.4fr)_136px_102px_88px_92px_24px]">
          <span className="text-center">순위</span>
          <span>
            {mode === "weapon"
              ? "무기 · 최다 채용 장비 조합"
              : "실전 풀세트 장비 조합"}
          </span>
          <span>킬 비율</span>
          <span className="text-right">표본 · 관측 비중</span>
          <span className="text-right">평균 IP</span>
          <span className="text-right">평균 킬 명성</span>
          <span />
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">
            알비온 공식 킬보드에서 최근 전투 통계를 집계하고 있습니다...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            선택한 조건에 해당하는 킬보드 통계가 없습니다. 필터를 넓히거나 다른
            서버를 선택해 보세요.
          </div>
        ) : (
          <div className={loading ? "opacity-60 transition" : ""}>
            {filteredItems.map((item, idx) => (
              <MetaRow
                key={item.id}
                item={item}
                rank={(page - 1) * 60 + idx + 1}
                region={region}
              />
            ))}
          </div>
        )}
      </section>

      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Trophy className="h-3.5 w-3.5 text-amberforge-400/70" />
        추천순은 소수 표본의 영향을 줄인 킬 비율과 관측 횟수를 함께 반영합니다.
      </p>
    </div>
  );
}
