"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Compass,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  estimateHops,
  WORLD_MAP_ZONES,
  type ResourceType,
  type WorldZoneDetail,
  type ZoneBiome,
  type ZonePvpColor,
} from "@/lib/albion/world-map-data";

type DesiredContent =
  | "solo_fame"
  | "safe_farm"
  | "high_tier_bz"
  | "gather_ore"
  | "gather_wood"
  | "gather_fiber"
  | "gather_hide"
  | "gather_stone"
  | "small_pvp"
  | "faction_war";

const CONTENT_OPTIONS: Array<{
  id: DesiredContent;
  label: string;
  hint: string;
}> = [
  { id: "solo_fame", label: "오픈월드 솔로 명성 파밍", hint: "근거리 고효율 몹 파밍" },
  { id: "safe_farm", label: "안전 파밍 (비풀룻)", hint: "블루·옐로존 사망 손실 없음" },
  { id: "high_tier_bz", label: "고티어 블랙존 (T7~T8)", hint: "최상위 명성·보물·성" },
  { id: "gather_ore", label: "채집: 광석 (산·고원)", hint: "광석 주요/보통 지대" },
  { id: "gather_wood", label: "채집: 목재 (숲·늪)", hint: "목재 주요/보통 지대" },
  { id: "gather_fiber", label: "채집: 섬유 (늪·스텝)", hint: "섬유 주요/보통 지대" },
  { id: "gather_hide", label: "채집: 가죽 (스텝·숲)", hint: "가죽 주요/보통 지대" },
  { id: "gather_stone", label: "채집: 석재 (고원·산)", hint: "석재 주요/보통 지대" },
  { id: "small_pvp", label: "소규모 PvP · 밀수꾼 아지트", hint: "레드·블랙존 교전·보급" },
  { id: "faction_war", label: "세력 전쟁 (팩션전)", hint: "로얄 옐로·레드 전초기지" },
];

const PVP_STYLE: Record<
  ZonePvpColor,
  { label: string; fill: string; badge: string }
> = {
  city: { label: "도시/거점", fill: "#f59e0b", badge: "bg-amberforge-500/20 text-amberforge-300" },
  blue: { label: "블루존", fill: "#38bdf8", badge: "bg-sky-500/20 text-sky-300" },
  yellow: { label: "옐로존", fill: "#eab308", badge: "bg-yellow-500/20 text-yellow-300" },
  red: { label: "레드존", fill: "#ef4444", badge: "bg-crimson-500/20 text-crimson-300" },
  black: { label: "블랙존", fill: "#a855f7", badge: "bg-purple-500/20 text-purple-300" },
};

const CITY_ICON_BY_NAME: Record<string, string> = {
  Thetford: "/game-assets/world/city_swamp.webp",
  Lymhurst: "/game-assets/world/city_forest.webp",
  Bridgewatch: "/game-assets/world/city_steppe.webp",
  Martlock: "/game-assets/world/city_highlands.webp",
  "Fort Sterling": "/game-assets/world/city_mountains.webp",
  Caerleon: "/game-assets/world/city_caerleon.webp",
};

const QUICK_LOCATIONS = [
  "Thetford",
  "Lymhurst",
  "Bridgewatch",
  "Martlock",
  "Fort Sterling",
  "Caerleon",
  "Arthur's Rest",
  "Morgana's Rest",
  "Merlyn's Rest",
];

function scoreZoneForContent(
  zone: WorldZoneDetail,
  origin: WorldZoneDetail,
  content: DesiredContent,
  risk: "safe" | "red" | "black",
): { score: number; hops: number; reason: string } | null {
  if (zone.pvp === "city") return null;
  if (risk === "safe" && (zone.pvp === "red" || zone.pvp === "black")) return null;
  if (risk === "red" && zone.pvp === "black") return null;

  const hops = estimateHops(origin, zone);
  let score = 100 - hops * 7;
  let reason = "";

  const resDensity = (type: ResourceType) =>
    zone.resources.find((r) => r.type === type)?.density ?? null;

  switch (content) {
    case "safe_farm": {
      if (zone.pvp !== "blue" && zone.pvp !== "yellow") return null;
      score += zone.pvp === "yellow" ? 30 : 18;
      score += zone.tier * 6;
      reason = `비풀룻 ${PVP_STYLE[zone.pvp].label} · T${zone.tier} 안전 파밍`;
      break;
    }
    case "solo_fame": {
      score += zone.tier * 9;
      if (zone.pvp === "black") score += 22;
      else if (zone.pvp === "red") score += 14;
      reason = `T${zone.tier} ${zone.faction} 몹 · 출발지 기준 약 ${hops}홉`;
      break;
    }
    case "high_tier_bz": {
      if (zone.pvp !== "black" || zone.tier < 7) return null;
      score += zone.tier === 8 ? 40 : 25;
      if (zone.pois.some((p) => p.includes("성"))) score += 10;
      reason = `T${zone.tier} 블랙존 심층부${zone.pois.length > 0 ? ` · ${zone.pois[0]}` : ""}`;
      break;
    }
    case "gather_ore":
    case "gather_wood":
    case "gather_fiber":
    case "gather_hide":
    case "gather_stone": {
      const map: Record<string, ResourceType> = {
        gather_ore: "광석",
        gather_wood: "목재",
        gather_fiber: "섬유",
        gather_hide: "가죽",
        gather_stone: "석재",
      };
      const target = map[content];
      const d = resDensity(target);
      if (!d || d === "적음") return null;
      score += d === "주요" ? 42 : 20;
      score += zone.tier * 7;
      if (zone.pois.includes("풍부한 자원 지대")) score += 15;
      reason = `${target} ${d} 산출 (${zone.biome}) · T${zone.tier}`;
      break;
    }
    case "small_pvp": {
      if (zone.pvp !== "red" && zone.pvp !== "black") return null;
      score += zone.tier * 7;
      if (zone.pois.includes("밀수꾼의 아지트")) score += 26;
      if (zone.pois.some((p) => p.includes("전초기지"))) score += 15;
      reason = `${PVP_STYLE[zone.pvp].label} T${zone.tier}${zone.pois.length > 0 ? ` · ${zone.pois.join(", ")}` : ""}`;
      break;
    }
    case "faction_war": {
      if (zone.continent !== "로얄 대륙") return null;
      if (zone.pvp === "red") score += 28;
      else if (zone.pvp === "yellow") score += 20;
      reason = `${zone.nearestCity} 세력전 구역 (${PVP_STYLE[zone.pvp].label} T${zone.tier})`;
      break;
    }
  }

  return { score, hops, reason };
}

export function WorldMapExplorer() {
  const [mode, setMode] = useState<"recommend" | "explore">("recommend");

  // Recommender state
  const [originId, setOriginId] = useState(
    () =>
      WORLD_MAP_ZONES.find((z) => z.name === "Bridgewatch")?.id ??
      WORLD_MAP_ZONES[0]?.id ??
      "",
  );
  const [originSearch, setOriginSearch] = useState("");
  const [desiredContent, setDesiredContent] =
    useState<DesiredContent>("solo_fame");
  const [risk, setRisk] = useState<"safe" | "red" | "black">("black");

  // Explore filter state
  const [search, setSearch] = useState("");
  const [pvpFilter, setPvpFilter] = useState<ZonePvpColor | "all">("all");
  const [tierFilter, setTierFilter] = useState<number | "all">("all");
  const [biomeFilter, setBiomeFilter] = useState<ZoneBiome | "all">("all");
  const [resourceFilter, setResourceFilter] = useState<ResourceType | "all">(
    "all",
  );

  // Map view & selection
  const [continentFocus, setContinentFocus] = useState<
    "all" | "royal" | "outlands"
  >("all");
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const originZone = useMemo(
    () =>
      WORLD_MAP_ZONES.find((z) => z.id === originId) ?? WORLD_MAP_ZONES[0],
    [originId],
  );

  const originMatches = useMemo(() => {
    const q = originSearch.trim().toLowerCase();
    if (!q) return [];
    return WORLD_MAP_ZONES.filter(
      (z) =>
        z.name.toLowerCase().includes(q) || z.region.toLowerCase().includes(q),
    ).slice(0, 8);
  }, [originSearch]);

  const recommendations = useMemo(() => {
    if (!originZone) return [];
    const scored: Array<{
      zone: WorldZoneDetail;
      score: number;
      hops: number;
      reason: string;
    }> = [];
    for (const z of WORLD_MAP_ZONES) {
      const r = scoreZoneForContent(z, originZone, desiredContent, risk);
      if (r) scored.push({ zone: z, ...r });
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, 8);
  }, [originZone, desiredContent, risk]);

  const filteredZones = useMemo(() => {
    const q = search.trim().toLowerCase();
    return WORLD_MAP_ZONES.filter((z) => {
      if (pvpFilter !== "all" && z.pvp !== pvpFilter) return false;
      if (tierFilter !== "all" && z.tier !== tierFilter) return false;
      if (biomeFilter !== "all" && z.biome !== biomeFilter) return false;
      if (
        resourceFilter !== "all" &&
        !z.resources.some((r) => r.type === resourceFilter)
      )
        return false;
      if (q && !z.name.toLowerCase().includes(q) && !z.region.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [search, pvpFilter, tierFilter, biomeFilter, resourceFilter]);

  const recIds = useMemo(
    () => new Set(recommendations.map((r) => r.zone.id)),
    [recommendations],
  );
  const filteredIds = useMemo(
    () => new Set(filteredZones.map((z) => z.id)),
    [filteredZones],
  );

  const selectedZone = useMemo(
    () => WORLD_MAP_ZONES.find((z) => z.id === selectedId) ?? null,
    [selectedId],
  );

  const viewBox =
    continentFocus === "royal"
      ? "20 35 470 490"
      : continentFocus === "outlands"
        ? "505 35 480 490"
        : "0 0 1000 560";

  return (
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs tracking-[.22em] text-amberforge-400">
            ALBION · WORLD MAP &amp; SMART RECOMMENDER
          </p>
          <div className="flex gap-2 text-xs">
            <Link
              href="/events"
              className="rounded-lg border border-obsidian-700 bg-obsidian-950/80 px-3 py-1 font-semibold text-slate-200 hover:border-amberforge-400"
            >
              일일 보너스 · 이벤트 →
            </Link>
            <Link
              href="/mobs"
              className="rounded-lg border border-obsidian-700 bg-obsidian-950/80 px-3 py-1 font-semibold text-slate-200 hover:border-amberforge-400"
            >
              몹 도감 →
            </Link>
          </div>
        </div>
        <h1 className="my-3 text-3xl font-extrabold text-slate-50">
          월드맵 · 내 위치 기반 컨텐츠 추천
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
          로얄 대륙과 아웃랜드 전체 <strong>{WORLD_MAP_ZONES.length}개 구역</strong>을
          탐색하고, <strong>현재 내 위치와 하고 싶은 컨텐츠</strong>를 고르면
          이동 거리와 자원·티어 효율을 따져 최적의 구역을 추천해 드립니다.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT PANEL: Recommender / Explore */}
        <aside className="panel-surface space-y-4 p-4 lg:col-span-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-obsidian-800 bg-obsidian-950 p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode("recommend")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold transition ${
                mode === "recommend"
                  ? "bg-amberforge-500 text-obsidian-950"
                  : "text-slate-300 hover:text-slate-100"
              }`}
            >
              <Sparkles size={14} />내 위치 기반 추천
            </button>
            <button
              type="button"
              onClick={() => setMode("explore")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold transition ${
                mode === "explore"
                  ? "bg-amberforge-500 text-obsidian-950"
                  : "text-slate-300 hover:text-slate-100"
              }`}
            >
              <Compass size={14} />
              구역 필터 탐색
            </button>
          </div>

          {mode === "recommend" ? (
            <div className="space-y-4">
              {/* Current Location */}
              <div className="space-y-1.5">
                <p className="flex items-center justify-between text-xs text-slate-400">
                  <span>① 현재 내 위치</span>
                  <strong className="text-amberforge-300">
                    {originZone?.name} ({originZone?.region})
                  </strong>
                </p>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amberforge-400" />
                  <input
                    type="search"
                    value={originSearch}
                    onChange={(e) => setOriginSearch(e.target.value)}
                    placeholder="현재 있는 도시 또는 구역명 검색..."
                    className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-1.5 pl-8 pr-3 text-xs text-slate-100"
                  />
                  {originMatches.length > 0 && (
                    <div className="absolute z-30 mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 shadow-xl">
                      {originMatches.map((z) => (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => {
                            setOriginId(z.id);
                            setOriginSearch("");
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-slate-200 hover:bg-obsidian-800"
                        >
                          <span className="font-semibold">{z.name}</span>
                          <span className="text-[10px] text-slate-400">
                            {z.region}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1">
                  {QUICK_LOCATIONS.map((name) => {
                    const found = WORLD_MAP_ZONES.find((z) => z.name === name);
                    if (!found) return null;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setOriginId(found.id)}
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          originId === found.id
                            ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                            : "border-obsidian-800 bg-obsidian-950 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Desired Content */}
              <div className="space-y-1.5">
                <p className="text-xs text-slate-400">② 하고 싶은 컨텐츠</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CONTENT_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDesiredContent(c.id)}
                      className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                        desiredContent === c.id
                          ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-200"
                          : "border-obsidian-800 bg-obsidian-950 text-slate-300 hover:border-obsidian-600"
                      }`}
                    >
                      <p className="font-bold leading-tight">{c.label}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {c.hint}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Risk Tolerance */}
              <div className="space-y-1.5">
                <p className="text-xs text-slate-400">③ 허용 위험도</p>
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {(
                    [
                      ["safe", "안전 (블루·옐로)"],
                      ["red", "레드존까지"],
                      ["black", "블랙존 포함"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRisk(id)}
                      className={`rounded-lg border py-1.5 font-semibold ${
                        risk === id
                          ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                          : "border-obsidian-800 bg-obsidian-950 text-slate-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recommended Zones List */}
              <div className="space-y-2 border-t border-obsidian-800 pt-3">
                <p className="flex items-center justify-between text-xs font-extrabold text-slate-100">
                  <span>추천 구역 TOP {recommendations.length}</span>
                  <span className="text-[11px] font-normal text-slate-400">
                    클릭 시 지도 하이라이트
                  </span>
                </p>
                {recommendations.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    선택한 위험도 조건에 맞는 구역이 없습니다. 위험도를 넓혀
                    보세요.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {recommendations.map((rec, idx) => (
                      <button
                        key={rec.zone.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(rec.zone.id);
                          setContinentFocus(
                            rec.zone.continent === "아웃랜드"
                              ? "outlands"
                              : "royal",
                          );
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border p-2.5 text-left text-xs transition ${
                          selectedId === rec.zone.id
                            ? "border-amberforge-400 bg-amberforge-500/15"
                            : "border-obsidian-800 bg-obsidian-950 hover:border-obsidian-600"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold text-amberforge-400">
                              #{idx + 1}
                            </span>
                            <span className="truncate font-bold text-slate-100">
                              {rec.zone.name}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${PVP_STYLE[rec.zone.pvp].badge}`}
                            >
                              T{rec.zone.tier}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-400">
                            {rec.reason}
                          </p>
                        </div>
                        <span className="shrink-0 rounded bg-obsidian-900 px-2 py-1 text-[11px] font-bold text-sky-300 tabular-nums">
                          약 {rec.hops}홉
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="구역명 검색..."
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-1.5 pl-8 pr-3 text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="PvP 등급"
                  value={pvpFilter}
                  onChange={(e) =>
                    setPvpFilter(e.target.value as ZonePvpColor | "all")
                  }
                  className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100"
                >
                  <option value="all">모든 PvP 존</option>
                  <option value="city">도시 / 거점</option>
                  <option value="blue">블루존</option>
                  <option value="yellow">옐로존</option>
                  <option value="red">레드존</option>
                  <option value="black">블랙존</option>
                </select>
                <select
                  aria-label="티어"
                  value={tierFilter}
                  onChange={(e) =>
                    setTierFilter(
                      e.target.value === "all" ? "all" : Number(e.target.value),
                    )
                  }
                  className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100"
                >
                  <option value="all">모든 티어</option>
                  {[4, 5, 6, 7, 8].map((t) => (
                    <option key={t} value={t}>
                      T{t}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="바이옴"
                  value={biomeFilter}
                  onChange={(e) =>
                    setBiomeFilter(e.target.value as ZoneBiome | "all")
                  }
                  className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100"
                >
                  <option value="all">모든 바이옴</option>
                  {(["숲", "늪", "스텝", "고원", "산", "안개"] as const).map(
                    (b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ),
                  )}
                </select>
                <select
                  aria-label="자원"
                  value={resourceFilter}
                  onChange={(e) =>
                    setResourceFilter(e.target.value as ResourceType | "all")
                  }
                  className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100"
                >
                  <option value="all">모든 자원</option>
                  {(["목재", "섬유", "가죽", "석재", "광석"] as const).map(
                    (r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <p className="text-[11px] text-slate-400">
                필터 일치: <strong className="text-slate-100">{filteredZones.length}</strong>개 구역
              </p>

              <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
                {filteredZones.slice(0, 60).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setSelectedId(z.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left transition ${
                      selectedId === z.id
                        ? "border-amberforge-400 bg-amberforge-500/15"
                        : "border-obsidian-800 bg-obsidian-950 hover:border-obsidian-600"
                    }`}
                  >
                    <span className="truncate font-semibold text-slate-100">
                      {z.name}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${PVP_STYLE[z.pvp].badge}`}
                    >
                      T{z.tier} {PVP_STYLE[z.pvp].label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT PANEL: Interactive SVG World Map + Selected Zone Summary */}
        <div className="space-y-4 lg:col-span-7">
          <section className="panel-surface space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex gap-1.5">
                {(
                  [
                    ["all", "전체 월드"],
                    ["royal", "로얄 대륙"],
                    ["outlands", "아웃랜드 (블랙존)"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setContinentFocus(k)}
                    className={`rounded-lg border px-2.5 py-1 font-semibold ${
                      continentFocus === k
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="축소"
                  onClick={() => setZoom((z) => Math.max(0.85, z - 0.15))}
                  className="rounded border border-obsidian-700 p-1 text-slate-300 hover:text-white"
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  type="button"
                  aria-label="확대"
                  onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))}
                  className="rounded border border-obsidian-700 p-1 text-slate-300 hover:text-white"
                >
                  <ZoomIn size={13} />
                </button>
              </div>
            </div>

            <svg
              viewBox={viewBox}
              className="h-[420px] w-full rounded-xl border border-obsidian-800 bg-[#080c15]"
            >
              <g
                transform={`translate(${500 * (1 - zoom)}, ${280 * (1 - zoom)}) scale(${zoom})`}
              >
                {/* Official Albion World Map Texture Backdrop */}
                <image
                  href="/game-assets/world/worldmap.webp"
                  x="0"
                  y="0"
                  width="1000"
                  height="560"
                  preserveAspectRatio="xMidYMid slice"
                  opacity="0.22"
                />

                {/* Continent Silhouettes */}
                <ellipse
                  cx="265"
                  cy="285"
                  rx="215"
                  ry="225"
                  fill="#0f172a"
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                <text
                  x="265"
                  y="48"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="800"
                  fill="#94a3b8"
                >
                  로얄 대륙 (ROYAL CONTINENT)
                </text>

                <ellipse
                  cx="745"
                  cy="285"
                  rx="225"
                  ry="230"
                  fill="#130d1d"
                  stroke="#4c1d95"
                  strokeWidth="1.5"
                />
                <text
                  x="745"
                  y="48"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="800"
                  fill="#c084fc"
                >
                  아웃랜드 (OUTLANDS · BLACK ZONE)
                </text>

                {/* Route line from Origin to Selected Zone */}
                {originZone && selectedZone && originZone.id !== selectedZone.id && (
                  <line
                    x1={originZone.x}
                    y1={originZone.y}
                    x2={selectedZone.x}
                    y2={selectedZone.y}
                    stroke="#34d399"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                  />
                )}

                {/* Zone Dots */}
                {WORLD_MAP_ZONES.map((z) => {
                  const isOrigin = originZone?.id === z.id;
                  const isSelected = selectedId === z.id;
                  const isRec = mode === "recommend" && recIds.has(z.id);
                  const isFiltered = mode === "explore" && filteredIds.has(z.id);
                  const dimmed =
                    (mode === "explore" && !isFiltered) ||
                    (mode === "recommend" && !isRec && !isOrigin && z.pvp !== "city");

                  const r =
                    isOrigin || isSelected
                      ? 8
                      : z.pvp === "city"
                        ? 6.5
                        : isRec
                          ? 6
                          : 3.6;

                  return (
                    <g
                      key={z.id}
                      onClick={() => setSelectedId(z.id)}
                      className="cursor-pointer"
                      opacity={dimmed ? 0.22 : 1}
                    >
                      {CITY_ICON_BY_NAME[z.name] ? (
                        <image
                          href={CITY_ICON_BY_NAME[z.name]}
                          x={z.x - 11}
                          y={z.y - 11}
                          width={22}
                          height={22}
                        />
                      ) : (
                        <circle
                          cx={z.x}
                          cy={z.y}
                          r={r}
                          fill={
                            isOrigin
                              ? "#34d399"
                              : isRec
                                ? "#fbbf24"
                                : PVP_STYLE[z.pvp].fill
                          }
                          stroke={isSelected ? "#ffffff" : "#0b0f19"}
                          strokeWidth={isSelected || isOrigin ? 2 : 0.8}
                        />
                      )}
                      {(z.pvp === "city" || isOrigin || isSelected) && (
                        <text
                          x={z.x}
                          y={z.y - r - 4}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="800"
                          fill={isOrigin ? "#6ee7b7" : "#f8fafc"}
                        >
                          {z.name}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-full bg-jade-400" />
                내 위치
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-full bg-amberforge-400" />
                추천 구역 / 도시
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-full bg-sky-400" />
                블루존
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-full bg-yellow-400" />
                옐로존
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-full bg-crimson-400" />
                레드존
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-full bg-purple-400" />
                블랙존
              </span>
            </div>
          </section>

          {/* Selected Zone Detail Card */}
          {selectedZone && (
            <section className="panel-surface space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-extrabold ${PVP_STYLE[selectedZone.pvp].badge}`}
                    >
                      T{selectedZone.tier} {PVP_STYLE[selectedZone.pvp].label}
                    </span>
                    <span className="text-xs text-slate-400">
                      {selectedZone.continent} · {selectedZone.biome} 바이옴 ·{" "}
                      {selectedZone.nearestCity} 인접
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-50">
                    {selectedZone.name}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {originZone && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-300">
                      <Navigation size={12} />내 위치에서 약{" "}
                      {estimateHops(originZone, selectedZone)}홉
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setOriginId(selectedZone.id)}
                    className="rounded-lg border border-amberforge-500/40 bg-amberforge-500/10 px-2.5 py-1 text-xs font-semibold text-amberforge-300 hover:bg-amberforge-500/20"
                  >
                    여기를 내 위치로 설정
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-lg border border-obsidian-800 bg-obsidian-950 p-3">
                  <p className="text-slate-400">채집 자원 (밀도)</p>
                  <p className="mt-1 font-bold text-slate-100">
                    {selectedZone.resources
                      .map((r) => `${r.type}(${r.density})`)
                      .join(" · ")}
                  </p>
                </div>
                <div className="rounded-lg border border-obsidian-800 bg-obsidian-950 p-3">
                  <p className="text-slate-400">주요 몬스터 팩션</p>
                  <p className="mt-1 font-bold text-slate-100">
                    {selectedZone.faction}
                  </p>
                </div>
                <div className="rounded-lg border border-obsidian-800 bg-obsidian-950 p-3">
                  <p className="text-slate-400">주요 지점 (POI)</p>
                  <p className="mt-1 font-bold text-slate-100">
                    {selectedZone.pois.length > 0
                      ? selectedZone.pois.join(" · ")
                      : "일반 오픈월드"}
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
