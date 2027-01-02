"use client";

import { usePageReturn } from "./use-page-return";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clock,
  Compass,
  Copy,
  Map as MapIcon,
  Network,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import aliases from "@/lib/albion/avalon-map-aliases.json";
import avalonMapsData from "@/lib/albion/avalon-maps.json";
import dynamic from "next/dynamic";

const AvalonPortalWorkspace = dynamic(
  () =>
    import("./avalon-portal-workspace").then((m) => m.AvalonPortalWorkspace),
  {
    ssr: false,
    loading: () => <p role="status">포탈 맵을 불러오는 중…</p>,
  },
);

export interface AvalonZone {
  id: number;
  slug: string;
  name: string;
  tier: number;
  isHo: boolean;
  hide: number;
  ore: number;
  fiber: number;
  wood: number;
  stone: number;
  largeGold: number;
  smallGold: number;
  rare: number;
  common: number;
  dungeons: number;
}

const ALL_ZONES: AvalonZone[] = avalonMapsData as AvalonZone[];

interface RouteStop {
  uid: string;
  zoneId: number;
  zoneName: string;
  tier: number;
  expiresAtMs: number | null;
  portalSize: "2인" | "7인" | "20인";
}

const SAVED_KEY = "albiongg_avalon_saved_v1";
const ROUTE_KEY = "albiongg_avalon_route_v1";

function tierBadgeClass(tier: number): string {
  if (tier === 8) return "border-slate-200/50 bg-slate-100/15 text-slate-100";
  if (tier === 6)
    return "border-amberforge-400/50 bg-amberforge-500/20 text-amberforge-300";
  return "border-sky-400/50 bg-sky-500/20 text-sky-300";
}

function formatCountdown(expiresAtMs: number, nowMs: number): string {
  const diffSec = Math.floor((expiresAtMs - nowMs) / 1000);
  if (diffSec <= 0) return "만료됨";
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h > 0) return `${h}시간 ${m}분 남음`;
  return `${m}분 남음`;
}

// Zones with identical terrain share one local image.
const mapAliases: Record<number, number> = aliases;

function mapImageUrl(id: number): string {
  return `/game-assets/avalon/maps/${mapAliases[id] ?? id}.webp`;
}

function MapCredit({ zone }: { zone: AvalonZone }) {
  return (
    <a
      href={`https://www.albionmaps.com.br/maps/${zone.id}-${zone.slug}?lang=ko`}
      target="_blank"
      rel="noopener noreferrer"
      className="block text-right text-[11px] text-slate-400 hover:text-amberforge-300"
    >
      지도 원본 · Avalon Travelers / Albion Maps ↗
    </a>
  );
}

export function AvalonMapExplorer({
  initialMapId,
}: {
  initialMapId?: string | null;
}) {
  const [sharedId, setSharedId] = useState(initialMapId);
  const [mainTab, setMainTab] = useState<"workspace" | "directory">(
    initialMapId ? "workspace" : "directory",
  );
  const [externalAddZone, setExternalAddZone] = useState<AvalonZone | null>(
    null,
  );
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<number | "all">("all");
  const [hoOnly, setHoOnly] = useState(false);
  const [chestFilter, setChestFilter] = useState<
    "all" | "largeGold" | "smallGold" | "rare" | "dungeons"
  >("all");
  const [resourceFilter, setResourceFilter] = useState<
    "all" | "hide" | "ore" | "fiber" | "wood" | "stone"
  >("all");
  const [sortBy, setSortBy] = useState<"tier" | "gold" | "gather" | "name">(
    "tier",
  );
  const [page, setPage] = useState(0);

  usePageReturn("agg:avalon", { query, tierFilter, hoOnly, chestFilter, resourceFilter, sortBy, page }, saved => {
    setQuery(saved.query);
    setTierFilter(saved.tierFilter);
    setHoOnly(saved.hoOnly);
    setChestFilter(saved.chestFilter);
    setResourceFilter(saved.resourceFilter);
    setSortBy(saved.sortBy);
    setPage(saved.page);
  });
  const [selectedZone, setSelectedZone] = useState<AvalonZone | null>(null);

  const [zoomed, setZoomed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [route, setRoute] = useState<RouteStop[]>([]);
  const [ready, setReady] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [added, setAdded] = useState<number | null>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]");
      const stops = JSON.parse(localStorage.getItem(ROUTE_KEY) ?? "[]");
      if (Array.isArray(saved)) setSavedIds(saved);
      if (Array.isArray(stops)) setRoute(stops);
      setReady(true);
    } catch {
      /* Leave unreadable storage untouched. */
    }
  }, []);
  const [copiedRoute, setCopiedRoute] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds));
    } catch {}
  }, [savedIds, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(ROUTE_KEY, JSON.stringify(route));
    } catch {}
  }, [route, ready]);

  const savedZones = useMemo(
    () =>
      savedIds
        .map((id) => ALL_ZONES.find((z) => z.id === id))
        .filter((z): z is AvalonZone => Boolean(z)),
    [savedIds],
  );

  const filtered = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/[\s-]+/)
      .filter(Boolean);

    return ALL_ZONES.filter((z) => {
      if (tierFilter !== "all" && z.tier !== tierFilter) return false;
      if (hoOnly && !z.isHo) return false;
      if (chestFilter !== "all" && z[chestFilter] <= 0) return false;
      if (resourceFilter !== "all" && z[resourceFilter] <= 0) return false;
      if (tokens.length > 0) {
        const lower = z.name.toLowerCase();
        for (const tok of tokens) {
          if (!lower.includes(tok)) return false;
        }
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === "gold") {
        return (
          b.largeGold * 3 + b.smallGold - (a.largeGold * 3 + a.smallGold) ||
          b.tier - a.tier
        );
      }
      if (sortBy === "gather") {
        const gA = a.hide + a.ore + a.fiber + a.wood + a.stone;
        const gB = b.hide + b.ore + b.fiber + b.wood + b.stone;
        return gB - gA || b.tier - a.tier;
      }
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return (
        b.tier - a.tier ||
        b.largeGold - a.largeGold ||
        a.name.localeCompare(b.name)
      );
    });
  }, [query, tierFilter, hoOnly, chestFilter, resourceFilter, sortBy]);

  const pageSize = 24;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const slice = filtered.slice(page * pageSize, (page + 1) * pageSize);

  function toggleSave(id: number) {
    setSavedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [id, ...prev].slice(0, 12),
    );
  }

  function changePage(next: number) {
    setPage(next);
    requestAnimationFrame(() =>
      document.getElementById("zone-results")?.scrollIntoView(),
    );
  }
  function addToRoute(z: AvalonZone) {
    setAdded(z.id);
    setCopyError(false);
    setCopiedRoute(false);
    setRoute((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        zoneId: z.id,
        zoneName: z.name,
        tier: z.tier,
        expiresAtMs: null,
        portalSize: "7인",
      },
    ]);
  }

  function setStopTimer(uid: string, hours: number) {
    setRoute((prev) =>
      prev.map((s) =>
        s.uid === uid
          ? { ...s, expiresAtMs: Date.now() + hours * 3_600_000 }
          : s,
      ),
    );
  }

  function cyclePortalSize(uid: string) {
    const order: Array<"2인" | "7인" | "20인"> = ["2인", "7인", "20인"];
    setRoute((prev) =>
      prev.map((s) =>
        s.uid === uid
          ? { ...s, portalSize: order[(order.indexOf(s.portalSize) + 1) % 3] }
          : s,
      ),
    );
  }

  const discordRouteText = useMemo(() => {
    if (route.length === 0) return "";
    return route
      .map((s) => {
        const timer = s.expiresAtMs
          ? ` (${s.portalSize} · <t:${Math.floor(s.expiresAtMs / 1000)}:R>)`
          : ` (${s.portalSize})`;
        return `**T${s.tier} ${s.zoneName}**${timer}`;
      })
      .join(" → ");
  }, [route]);

  async function handleCopyDiscordRoute() {
    if (!discordRouteText) return;
    try {
      await navigator.clipboard.writeText(discordRouteText);
      setCopyError(false);
    } catch {
      setCopiedRoute(false);
      setCopyError(true);
      return;
    }
    setCopiedRoute(true);
    setTimeout(() => setCopiedRoute(false), 2500);
  }

  function openZoneModal(z: AvalonZone) {
    setZoomed(false);
    setSelectedZone(z);
    setAdded(null);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }

  const similarZones = useMemo(() => {
    if (!selectedZone) return [];
    const target = selectedZone;
    return ALL_ZONES.filter((z) => z.id !== target.id && z.tier === target.tier)
      .map((z) => {
        const score =
          (z.isHo === target.isHo ? 3 : 0) -
          Math.abs(z.hide - target.hide) -
          Math.abs(z.ore - target.ore) -
          Math.abs(z.fiber - target.fiber) -
          Math.abs(z.wood - target.wood) -
          Math.abs(z.stone - target.stone) -
          Math.abs(z.largeGold - target.largeGold) * 2 -
          Math.abs(z.smallGold - target.smallGold);
        return { z, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.z);
  }, [selectedZone]);

  return (
    <div className="atlas avalon space-y-3">
      <section className="frontier build-banner">
        <h1>아발론 지도</h1>
        <p className="text-sm text-slate-200">
          구역을 찾아 경로를 만들고 포탈 연결과 남은 시간을 관리하세요.
        </p>
      </section>
      <div id="avalon-tools" className="grid grid-cols-2 gap-2 scroll-mt-20">
        {(
          [
            ["directory", "아발론 구역 도감", "구역 도감", MapIcon],
            ["workspace", "실시간 포탈 맵", "포탈 맵", Network],
          ] as const
        ).map(([id, label, short, Icon]) => (
          <button
            key={id}
            aria-label={label}
            aria-pressed={mainTab === id}
            onClick={() => setMainTab(id)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-obsidian-700 bg-obsidian-950 text-sm font-bold text-slate-300 aria-pressed:border-amberforge-400 aria-pressed:bg-amberforge-500/15 aria-pressed:text-amberforge-300"
          >
            <Icon size={16} />
            {short}
          </button>
        ))}
      </div>
      {mainTab === "workspace" && (
        <AvalonPortalWorkspace
          initialMapId={sharedId}
          onShared={setSharedId}
          externalAddZone={externalAddZone}
          onClearExternalAdd={() => setExternalAddZone(null)}
        />
      )}

      {mainTab === "directory" && (
        <>
          <details
            id="my-route"
            className="panel-surface scroll-mt-20 px-3 text-sm"
          >
            <summary className="cursor-pointer py-3 font-semibold text-amberforge-300">
              <Compass className="mr-1 inline size-4" />내 경로 ({route.length})
            </summary>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <p className="text-xs text-slate-300">
                구역 카드의 + 경로로 추가하고 포탈 인원과 만료 시간을
                지정하세요.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyDiscordRoute}
                  disabled={route.length === 0}
                  className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs disabled:opacity-40"
                >
                  {copiedRoute ? <Check size={14} /> : <Copy size={14} />}
                  {copiedRoute ? "디스코드 경로 복사됨!" : "디스코드 경로 복사"}
                </button>
                {route.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("경로를 모두 비울까요?")) {
                        setRoute([]);
                        setAdded(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-900 px-2.5 py-1.5 text-xs text-slate-300 hover:border-crimson-400"
                  >
                    <RotateCcw size={13} />
                    비우기
                  </button>
                )}
              </div>
            </div>

            {route.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {route.map((stop, idx) => (
                    <div
                      key={stop.uid}
                      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs"
                    >
                      {idx > 0 && (
                        <span className="mr-1 font-bold text-amberforge-400">
                          →
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${tierBadgeClass(stop.tier)}`}
                      >
                        T{stop.tier}
                      </span>
                      <span className="font-bold text-slate-100">
                        {stop.zoneName}
                      </span>
                      <button
                        type="button"
                        onClick={() => cyclePortalSize(stop.uid)}
                        title="포탈 인원수 변경"
                        className="rounded bg-obsidian-800 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-obsidian-700"
                      >
                        {stop.portalSize}
                      </button>
                      <div className="flex items-center gap-1">
                        {[1, 2, 4, 6].map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => setStopTimer(stop.uid, h)}
                            className="rounded border border-obsidian-700 bg-obsidian-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-amberforge-400 hover:text-amberforge-300"
                          >
                            +{h}h
                          </button>
                        ))}
                      </div>
                      {stop.expiresAtMs && (
                        <span className="inline-flex items-center gap-1 rounded bg-amberforge-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amberforge-300 tabular-nums">
                          <Clock size={10} />
                          {formatCountdown(stop.expiresAtMs, nowMs)}
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label="경로에서 삭제"
                        onClick={() => {
                          setRoute((prev) =>
                            prev.filter((x) => x.uid !== stop.uid),
                          );
                          setAdded(null);
                        }}
                        className="ml-1 text-slate-500 hover:text-crimson-400"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-obsidian-800 bg-obsidian-950/70 px-3 py-2 font-mono text-[11px] text-slate-400 break-all">
                  {copyError && (
                    <p role="alert" className="text-amberforge-300">
                      복사하지 못했습니다. 아래 경로를 선택해 직접 복사하세요.
                    </p>
                  )}
                  <span className="select-all">{discordRouteText}</span>
                </div>
              </div>
            )}
          </details>
          {savedZones.length > 0 && (
            <details className="panel-surface px-3 text-sm">
              <summary className="cursor-pointer py-3 font-semibold text-amberforge-300">
                <Star className="mr-1 inline size-4" />
                즐겨찾기 ({savedZones.length})
              </summary>
              <div className="flex flex-wrap gap-2">
                {savedZones.map((z) => (
                  <div
                    key={z.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-xs"
                  >
                    <span
                      className={`rounded border px-1 text-[10px] font-bold ${tierBadgeClass(z.tier)}`}
                    >
                      T{z.tier}
                    </span>
                    <button
                      type="button"
                      onClick={() => openZoneModal(z)}
                      className="font-semibold text-slate-100 hover:text-amberforge-300"
                    >
                      {z.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => addToRoute(z)}
                      title="경로에 추가"
                      className="text-amberforge-400 hover:text-amberforge-300"
                    >
                      <Plus size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSave(z.id)}
                      title="즐겨찾기 해제"
                      className="text-slate-500 hover:text-crimson-400"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}

          {/* Search & Multi-Filter Bar */}
          <section className="panel-surface space-y-2.5 p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                  aria-label="아발론 구역 검색"
                  placeholder="구역명 부분 검색 (예: ce av)"
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Tier pills */}
              {(["all", 8, 6, 4] as const).map((t) => (
                <button
                  key={String(t)}
                  aria-pressed={tierFilter === t}
                  type="button"
                  onClick={() => {
                    setTierFilter(t);
                    setPage(0);
                  }}
                  className={`rounded-lg border px-2 min-h-9 font-bold ${
                    tierFilter === t
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  {t === "all" ? "전체" : `T${t}`}
                </button>
              ))}

              <button
                type="button"
                aria-pressed={hoOnly}
                onClick={() => {
                  setHoOnly((v) => !v);
                  setPage(0);
                }}
                className={`rounded-lg border px-2 min-h-9 font-bold ${
                  hoOnly
                    ? "border-jade-400 bg-jade-500/20 text-jade-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                }`}
              >
                은신처
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              <select
                aria-label="상자 필터"
                value={chestFilter}
                onChange={(e) => {
                  setChestFilter(
                    e.target.value as
                      "all" | "largeGold" | "smallGold" | "rare" | "dungeons",
                  );
                  setPage(0);
                }}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100"
              >
                <option value="all">모든 상자 · 던전</option>
                <option value="largeGold">대형 황금 상자 있음</option>
                <option value="smallGold">소형 황금 상자 있음</option>
                <option value="rare">파란(희귀) 상자 있음</option>
                <option value="dungeons">아발론 던전 있음</option>
              </select>

              <select
                aria-label="채집 자원 필터"
                value={resourceFilter}
                onChange={(e) => {
                  setResourceFilter(
                    e.target.value as
                      "all" | "hide" | "ore" | "fiber" | "wood" | "stone",
                  );
                  setPage(0);
                }}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100"
              >
                <option value="all">모든 채집 자원</option>
                <option value="hide">가죽 스팟</option>
                <option value="ore">광석 스팟</option>
                <option value="fiber">섬유 스팟</option>
                <option value="wood">목재 스팟</option>
                <option value="stone">암석 스팟</option>
              </select>

              <select
                aria-label="정렬"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(
                    e.target.value as "tier" | "gold" | "gather" | "name",
                  );
                  setPage(0);
                }}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100"
              >
                <option value="tier">티어 높은 순</option>
                <option value="gold">황금 상자 많은 순</option>
                <option value="gather">채집 스팟 많은 순</option>
                <option value="name">이름순 (A-Z)</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span
                className="text-xs text-slate-300 tabular-nums"
                role="status"
              >
                검색 결과{" "}
                <strong className="text-slate-100">{filtered.length}</strong>개
              </span>
              <button
                className="min-h-9 text-xs text-amberforge-300"
                onClick={() => {
                  setQuery("");
                  setPage(0);
                  setHoOnly(false);
                  setTierFilter("all");
                  setResourceFilter("all");
                  setChestFilter("all");
                }}
              >
                필터 초기화
              </button>
            </div>
          </section>

          {/* Zone Cards Grid */}
          {slice.length === 0 ? (
            <div className="panel-surface p-10 text-center text-sm text-slate-400">
              조건에 일치하는 아발론 구역이 없습니다. 필터를 완화해 보세요.
            </div>
          ) : (
            <div
              id="zone-results"
              className="grid scroll-mt-20 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              {slice.map((z) => {
                const isSaved = savedIds.includes(z.id);
                const gatherTags = [
                  z.hide > 0 ? `가죽 ${z.hide}` : null,
                  z.ore > 0 ? `광석 ${z.ore}` : null,
                  z.fiber > 0 ? `섬유 ${z.fiber}` : null,
                  z.wood > 0 ? `목재 ${z.wood}` : null,
                  z.stone > 0 ? `암석 ${z.stone}` : null,
                ].filter(Boolean);

                return (
                  <article
                    key={z.id}
                    className="panel-surface flex flex-col justify-between gap-3 p-4 transition hover:border-amberforge-400/60"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openZoneModal(z)}
                          className="text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-extrabold ${tierBadgeClass(z.tier)}`}
                            >
                              T{z.tier}
                            </span>
                            {z.isHo && (
                              <span className="rounded bg-jade-500/20 px-1.5 py-0.5 text-[10px] font-bold text-jade-300">
                                HO 은신처
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 text-sm font-extrabold text-slate-50 hover:text-amberforge-300">
                            {z.name}
                          </h3>
                        </button>

                        <button
                          type="button"
                          aria-label="즐겨찾기"
                          aria-pressed={isSaved}
                          onClick={() => toggleSave(z.id)}
                          className="rounded p-1 text-slate-400 hover:text-amberforge-400"
                        >
                          <Star
                            size={15}
                            className={
                              isSaved
                                ? "fill-amberforge-400 text-amberforge-400"
                                : ""
                            }
                          />
                        </button>
                      </div>

                      {/* Inline Real Terrain Map Preview */}
                      <button
                        type="button"
                        onClick={() => openZoneModal(z)}
                        className="block w-full overflow-hidden rounded-lg border border-obsidian-800 bg-obsidian-950 transition hover:border-amberforge-400/70"
                        title="클릭하여 크게 보기"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={mapImageUrl(z.id)}
                          alt={`${z.name} 아발론 지형 지도`}
                          loading="lazy"
                          className="h-44 w-full object-contain"
                        />
                      </button>

                      <MapCredit zone={z} />

                      {/* Chests & Dungeons */}
                      <div className="flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                        {z.largeGold > 0 && (
                          <span className="rounded bg-amberforge-500/25 px-2 py-0.5 font-bold text-amberforge-200">
                            대형 황금 ×{z.largeGold}
                          </span>
                        )}
                        {z.smallGold > 0 && (
                          <span className="rounded bg-amberforge-500/15 px-2 py-0.5 font-semibold text-amberforge-300">
                            소형 황금 ×{z.smallGold}
                          </span>
                        )}
                        {z.rare > 0 && (
                          <span className="rounded bg-sky-500/20 px-2 py-0.5 font-semibold text-sky-300">
                            파란 상자 ×{z.rare}
                          </span>
                        )}
                        {z.common > 0 && (
                          <span className="rounded bg-jade-500/15 px-2 py-0.5 font-semibold text-jade-300">
                            초록 상자 ×{z.common}
                          </span>
                        )}
                        {z.dungeons > 0 && (
                          <span className="rounded bg-purple-500/20 px-2 py-0.5 font-semibold text-purple-300">
                            던전 ×{z.dungeons}
                          </span>
                        )}
                      </div>

                      {/* Gathering Spots */}
                      {gatherTags.length > 0 && (
                        <p className="text-[11px] text-slate-400">
                          채집: {gatherTags.join(" · ")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-obsidian-800 pt-2.5">
                      <button
                        type="button"
                        onClick={() => openZoneModal(z)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-amberforge-400 hover:underline"
                      >
                        <MapIcon size={13} />
                        지도 보기
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setExternalAddZone(z);
                            setMainTab("workspace");
                            document
                              .getElementById("avalon-tools")
                              ?.scrollIntoView();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20"
                        >
                          <Network size={11} />
                          그래프 추가
                        </button>
                        <button
                          type="button"
                          onClick={() => addToRoute(z)}
                          className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-amberforge-400 hover:text-amberforge-300"
                        >
                          <Plus size={11} />
                          {added === z.id ? "추가됨" : "경로"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => changePage(page - 1)}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 disabled:opacity-40"
              >
                이전
              </button>
              <span className="tabular-nums">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => changePage(page + 1)}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 disabled:opacity-40"
              >
                다음
              </button>
            </div>
          )}

          {route.length > 0 && (
            <button
              className="sticky bottom-3 z-20 flex min-h-11 w-full items-center justify-center rounded-lg border border-amberforge-500 bg-obsidian-950 text-sm font-bold text-amberforge-300 shadow-xl"
              onClick={() => {
                const el =
                  document.querySelector<HTMLDetailsElement>("#my-route");
                if (el) {
                  el.open = true;
                  el.scrollIntoView();
                }
              }}
            >
              경로 보기 · {route.length}개 구역 ↑
            </button>
          )}
          <dialog
            ref={dialog}
            aria-labelledby="zone-name"
            onClose={() => setSelectedZone(null)}
            onClick={(e) => {
              if (e.target === e.currentTarget) e.currentTarget.close();
            }}
            className="m-auto max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl overscroll-contain rounded-xl bg-obsidian-950 text-slate-100 backdrop:bg-black/80"
          >
            {selectedZone && (
              <div className="panel-surface space-y-3 px-3 pb-4 sm:px-5">
                <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-obsidian-800 bg-obsidian-950 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-extrabold ${tierBadgeClass(selectedZone.tier)}`}
                      >
                        T{selectedZone.tier}
                      </span>
                      {selectedZone.isHo && (
                        <span className="rounded bg-jade-500/20 px-2 py-0.5 text-xs font-bold text-jade-300">
                          HO 은신처 가능
                        </span>
                      )}
                    </div>
                    <h2
                      id="zone-name"
                      className="mt-1 text-base font-extrabold text-slate-50"
                    >
                      {selectedZone.name}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addToRoute(selectedZone)}
                      className="btn-forge inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                    >
                      <Plus size={13} />
                      {added === selectedZone.id ? "추가됨" : "경로에 추가"}
                    </button>
                    <button
                      type="button"
                      aria-label="닫기"
                      onClick={() => dialog.current?.close()}
                      className="rounded-lg border border-obsidian-700 p-1.5 text-slate-400 hover:text-slate-100"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Enlarged Real Terrain Map */}
                <div
                  key={selectedZone.id}
                  className="max-h-[58dvh] overflow-auto rounded-xl border border-obsidian-700 bg-obsidian-950"
                >
                  <button
                    type="button"
                    className={
                      zoomed
                        ? "block w-[200%] cursor-zoom-out"
                        : "block w-full cursor-zoom-in"
                    }
                    aria-label={zoomed ? "지도 축소" : "지도 확대"}
                    onClick={() => setZoomed(!zoomed)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mapImageUrl(selectedZone.id)}
                      alt={`${selectedZone.name} 아발론 지형 지도`}
                      className="w-full object-contain"
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1">
                  <button
                    className="text-xs text-amberforge-300"
                    onClick={() => setZoomed(!zoomed)}
                  >
                    {zoomed ? "원본 크기" : "2배 확대"}
                  </button>
                  <MapCredit zone={selectedZone} />
                </div>

                {/* Zone Details Summary */}
                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-obsidian-800 bg-obsidian-950 p-3">
                    <p className="text-slate-400">상자 · 던전</p>
                    <p className="mt-1 font-bold text-slate-100">
                      대형 황금 {selectedZone.largeGold} · 소형 황금{" "}
                      {selectedZone.smallGold} · 파랑 {selectedZone.rare} · 초록{" "}
                      {selectedZone.common} · 던전 {selectedZone.dungeons}
                    </p>
                  </div>
                  <div className="rounded-xl border border-obsidian-800 bg-obsidian-950 p-3">
                    <p className="text-slate-400">채집 스팟</p>
                    <p className="mt-1 font-bold text-slate-100">
                      가죽 {selectedZone.hide} · 광석 {selectedZone.ore} · 섬유{" "}
                      {selectedZone.fiber} · 목재 {selectedZone.wood} · 암석{" "}
                      {selectedZone.stone}
                    </p>
                  </div>
                </div>

                {/* Similar Zones (from AvalonTracker) */}
                {similarZones.length > 0 && (
                  <div className="space-y-2 border-t border-obsidian-800 pt-3">
                    <p className="text-xs font-bold text-slate-300">
                      비슷한 아발론 구역 (같은 T{selectedZone.tier} · 유사한
                      자원/상자 구성)
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {similarZones.map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => openZoneModal(sz)}
                          className="rounded-lg border border-obsidian-800 bg-obsidian-950 px-2.5 py-2 text-left text-xs transition hover:border-amberforge-400"
                        >
                          <p className="truncate font-bold text-slate-100">
                            {sz.name}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            황금 {sz.largeGold + sz.smallGold} · 파랑 {sz.rare}{" "}
                            · 던전 {sz.dungeons}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </dialog>
        </>
      )}
    </div>
  );
}
