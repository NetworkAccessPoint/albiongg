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
  computeAllHopsFrom,
  findShortestWorldPath,
  WORLD_MAP_ZONES,
  WORLD_ZONE_BY_ID,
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
  black: { label: "블랙존", fill: "#c084fc", badge: "bg-purple-500/20 text-purple-300" },
};

const BIOME_TERRAIN_FILL: Record<ZoneBiome, string> = {
  숲: "#2c4a21",
  늪: "#595c26",
  스텝: "#a88b50",
  고원: "#566b38",
  산: "#8e9eb2",
  안개: "#4c3568",
};

const TIER_DOT_COLOR: Record<number, string> = {
  5: "#38bdf8",
  6: "#f59e0b",
  7: "#f97316",
  8: "#ef4444",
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
  hops: number,
  content: DesiredContent,
  risk: "safe" | "red" | "black",
): { score: number; hops: number; reason: string } | null {
  if (zone.pvp === "city") return null;
  if (risk === "safe" && (zone.pvp === "red" || zone.pvp === "black")) return null;
  if (risk === "red" && zone.pvp === "black") return null;

  let score = 100 - hops * 6;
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
      reason = `T${zone.tier} ${zone.faction} · 실제 ${hops}홉 거리`;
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
      WORLD_MAP_ZONES.find((z) => z.name === "Caerleon")?.id ??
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

  // Continent view: Royal (aligned to real worldmap.webp!) vs Outlands (full biome terrain + portals!)
  const [continentView, setContinentView] = useState<
    "all" | "royal" | "outlands"
  >("all");
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const originZone = useMemo(
    () => WORLD_ZONE_BY_ID.get(originId) ?? WORLD_MAP_ZONES[0],
    [originId],
  );

  // Real BFS hop distances from current location
  const hopsFromOrigin = useMemo(
    () => (originZone ? computeAllHopsFrom(originZone.id) : new Map<string, number>()),
    [originZone],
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
      const hops = hopsFromOrigin.get(z.id);
      if (hops === undefined) continue;
      const r = scoreZoneForContent(z, hops, desiredContent, risk);
      if (r) scored.push({ zone: z, ...r });
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, 8);
  }, [originZone, hopsFromOrigin, desiredContent, risk]);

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
      if (
        q &&
        !z.name.toLowerCase().includes(q) &&
        !z.region.toLowerCase().includes(q)
      )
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
    () => (selectedId ? WORLD_ZONE_BY_ID.get(selectedId) ?? null : null),
    [selectedId],
  );

  // Real BFS shortest path between origin and selected zone
  const activeRouteIds = useMemo(() => {
    if (!originZone || !selectedZone || originZone.id === selectedZone.id)
      return [];
    return findShortestWorldPath(originZone.id, selectedZone.id) ?? [];
  }, [originZone, selectedZone]);

  const visibleZones = useMemo(
    () =>
      continentView === "all"
        ? WORLD_MAP_ZONES
        : WORLD_MAP_ZONES.filter((z) =>
            continentView === "royal"
              ? z.continent === "로얄 대륙"
              : z.continent === "아웃랜드",
          ),
    [continentView],
  );

  // Unique road edges within the visible continent
  const visibleEdges = useMemo(() => {
    const visibleSet = new Set(visibleZones.map((z) => z.id));
    const seen = new Set<string>();
    const edges: Array<{ a: WorldZoneDetail; b: WorldZoneDetail }> = [];
    for (const z of visibleZones) {
      for (const nid of z.neighbors) {
        if (!visibleSet.has(nid)) continue;
        const nb = WORLD_ZONE_BY_ID.get(nid);
        // Skip long cross-continent portal warp lines in "all" view so continents stay crisp
        if (!nb || nb.continent !== z.continent) continue;
        const key = z.id < nid ? `${z.id}-${nid}` : `${nid}-${z.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push({ a: z, b: nb });
      }
    }
    return edges;
  }, [visibleZones]);

  const getXY = (z: WorldZoneDetail) => {
    if (continentView === "royal") return { x: z.rx, y: z.ry };
    if (continentView === "outlands") return { x: z.ox, y: z.oy };
    // "all": Royal on left (0..512), Outlands on right (530..1070)
    return z.continent === "로얄 대륙"
      ? { x: z.rx, y: z.ry }
      : { x: z.ox + 530, y: z.oy + 20 };
  };

  const svgW =
    continentView === "all" ? 1070 : continentView === "royal" ? 512 : 540;
  const svgH = continentView === "outlands" ? 540 : 580;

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
          공식 월드 데이터(<code>world.xml</code>)의 실제 좌표와 도로 연결망을
          반영한 <strong>{WORLD_MAP_ZONES.length}개 구역</strong> 월드맵입니다.
          현재 위치와 하고 싶은 컨텐츠를 선택하면 실제 최단 홉 경로와 함께
          최적의 사냥터·채집지를 추천합니다.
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
                            setContinentView(
                              z.continent === "아웃랜드" ? "outlands" : "royal",
                            );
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
                        onClick={() => {
                          setOriginId(found.id);
                          setContinentView(
                            found.continent === "아웃랜드"
                              ? "outlands"
                              : "royal",
                          );
                        }}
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
                    실제 도로 최단 홉 기준
                  </span>
                </p>
                {recommendations.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    선택한 위험도 조건에 맞는 구역이 없습니다.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {recommendations.map((rec, idx) => (
                      <button
                        key={rec.zone.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(rec.zone.id);
                          setContinentView(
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
                          {rec.hops}홉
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
                  {[3, 4, 5, 6, 7, 8].map((t) => (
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
                  {(["숲", "늪", "스텝", "고원", "산"] as const).map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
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
                필터 일치:{" "}
                <strong className="text-slate-100">
                  {filteredZones.length}
                </strong>
                개 구역
              </p>

              <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
                {filteredZones.slice(0, 60).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(z.id);
                      setContinentView(
                        z.continent === "아웃랜드" ? "outlands" : "royal",
                      );
                    }}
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

        {/* RIGHT PANEL: Real-Coordinate World Map + Selected Zone Summary */}
        <div className="space-y-4 lg:col-span-7">
          <section className="panel-surface space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setContinentView("all")}
                  className={`rounded-lg border px-3 py-1.5 font-bold ${
                    continentView === "all"
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  전체 월드 (418)
                </button>
                <button
                  type="button"
                  onClick={() => setContinentView("royal")}
                  className={`rounded-lg border px-3 py-1.5 font-bold ${
                    continentView === "royal"
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  로얄 대륙 (134)
                </button>
                <button
                  type="button"
                  onClick={() => setContinentView("outlands")}
                  className={`rounded-lg border px-3 py-1.5 font-bold ${
                    continentView === "outlands"
                      ? "border-purple-400 bg-purple-500/20 text-purple-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  아웃랜드 · 블랙존 (284)
                </button>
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
                  onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))}
                  className="rounded border border-obsidian-700 p-1 text-slate-300 hover:text-white"
                >
                  <ZoomIn size={13} />
                </button>
              </div>
            </div>

            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-[520px] w-full rounded-xl border border-obsidian-800 bg-[#0d1821]"
            >
              <g
                transform={`translate(${(svgW / 2) * (1 - zoom)}, ${(svgH / 2) * (1 - zoom)}) scale(${zoom})`}
              >
                {/* Real Royal Continent Terrain Texture aligned pixel-for-pixel to world.xml! */}
                {(continentView === "royal" || continentView === "all") && (
                  <g>
                    <clipPath id="royal-clip">
                      <rect x="0" y="0" width="512" height="580" />
                    </clipPath>
                    <image
                      href="/game-assets/world/worldmap.webp"
                      x="0"
                      y="-444"
                      width="512"
                      height="1024"
                      opacity="0.92"
                      clipPath="url(#royal-clip)"
                    />
                    {continentView === "all" && (
                      <text
                        x="256"
                        y="24"
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="800"
                        fill="#e2e8f0"
                      >
                        로얄 대륙 (ROYAL CONTINENT)
                      </text>
                    )}
                  </g>
                )}

                {/* Authentic Outlands (Black Zone) Biome Landmass rendered from 284 official world.xml coordinates */}
                {(continentView === "outlands" || continentView === "all") && (
                  <g>
                    {/* Coastline glow */}
                    {WORLD_MAP_ZONES.filter((z) => z.continent === "아웃랜드").map(
                      (z) => {
                        const pos = getXY(z);
                        return (
                          <circle
                            key={`coast-${z.id}`}
                            cx={pos.x}
                            cy={pos.y}
                            r="26"
                            fill="#1b3142"
                          />
                        );
                      },
                    )}
                    {/* Biome terrain fill */}
                    {WORLD_MAP_ZONES.filter((z) => z.continent === "아웃랜드").map(
                      (z) => {
                        const pos = getXY(z);
                        return (
                          <circle
                            key={`land-${z.id}`}
                            cx={pos.x}
                            cy={pos.y}
                            r="20"
                            fill={BIOME_TERRAIN_FILL[z.biome]}
                            opacity="0.9"
                          />
                        );
                      },
                    )}
                    {continentView === "all" && (
                      <text
                        x="800"
                        y="24"
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="800"
                        fill="#d8b4fe"
                      >
                        아웃랜드 · 블랙존 (OUTLANDS)
                      </text>
                    )}
                  </g>
                )}

                {/* Real road connection edges from world.xml */}
                {visibleEdges.map(({ a, b }) => {
                  const pa = getXY(a);
                  const pb = getXY(b);
                  return (
                    <line
                      key={`${a.id}-${b.id}`}
                      x1={pa.x}
                      y1={pa.y}
                      x2={pb.x}
                      y2={pb.y}
                      stroke="#ffffff"
                      strokeOpacity="0.26"
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Active Real BFS Route Polyline */}
                {activeRouteIds.length >= 2 &&
                  activeRouteIds.slice(0, -1).map((fromId, i) => {
                    const toId = activeRouteIds[i + 1];
                    const za = WORLD_ZONE_BY_ID.get(fromId);
                    const zb = WORLD_ZONE_BY_ID.get(toId);
                    if (!za || !zb) return null;
                    if (
                      (continentView === "royal" &&
                        (za.continent !== "로얄 대륙" ||
                          zb.continent !== "로얄 대륙")) ||
                      (continentView === "outlands" &&
                        (za.continent !== "아웃랜드" ||
                          zb.continent !== "아웃랜드"))
                    ) {
                      return null;
                    }
                    const pa = getXY(za);
                    const pb = getXY(zb);
                    const isPortalJump = za.continent !== zb.continent;
                    return (
                      <line
                        key={`route-${fromId}-${toId}`}
                        x1={pa.x}
                        y1={pa.y}
                        x2={pb.x}
                        y2={pb.y}
                        stroke={isPortalJump ? "#38bdf8" : "#34d399"}
                        strokeWidth="3"
                        strokeDasharray={isPortalJump ? "6 4" : undefined}
                        strokeLinecap="round"
                      />
                    );
                  })}

                {/* Real-Coordinate Zone Nodes */}
                {visibleZones.map((z) => {
                  const pos = getXY(z);
                  const isOrigin = originZone?.id === z.id;
                  const isSelected = selectedId === z.id;
                  const isRec = mode === "recommend" && recIds.has(z.id);
                  const isFiltered = mode === "explore" && filteredIds.has(z.id);
                  const isOnRoute = activeRouteIds.includes(z.id);
                  const isPortal = z.name.includes("Portal");
                  const isRest = z.name.includes("Rest");
                  const dimmed =
                    (mode === "explore" && !isFiltered) ||
                    (mode === "recommend" &&
                      !isRec &&
                      !isOrigin &&
                      !isOnRoute &&
                      z.pvp !== "city");

                  const r =
                    isOrigin || isSelected
                      ? 7.5
                      : z.pvp === "city"
                        ? 6.5
                        : isRec
                          ? 6
                          : 3.6;

                  const fill = isOrigin
                    ? "#34d399"
                    : isRec
                      ? "#fbbf24"
                      : z.pvp === "black"
                        ? (TIER_DOT_COLOR[z.tier] ?? "#c084fc")
                        : PVP_STYLE[z.pvp].fill;

                  return (
                    <g
                      key={z.id}
                      onClick={() => setSelectedId(z.id)}
                      className="cursor-pointer"
                      opacity={dimmed ? 0.32 : 1}
                    >
                      {CITY_ICON_BY_NAME[z.name] ? (
                        <image
                          href={CITY_ICON_BY_NAME[z.name]}
                          x={pos.x - 13}
                          y={pos.y - 13}
                          width={26}
                          height={26}
                        />
                      ) : isPortal ? (
                        <image
                          href="/game-assets/world/portal.webp"
                          x={pos.x - 11}
                          y={pos.y - 11}
                          width={22}
                          height={22}
                        />
                      ) : (
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={r}
                          fill={isRest ? "#f59e0b" : fill}
                          stroke={isSelected || isOnRoute ? "#ffffff" : "#0b0f19"}
                          strokeWidth={isSelected || isOrigin ? 2 : 0.9}
                        />
                      )}
                      {(z.pvp === "city" || isOrigin || isSelected || isRec) && (
                        <text
                          x={pos.x}
                          y={pos.y - r - 4}
                          textAnchor="middle"
                          fontSize={z.pvp === "city" ? "9" : "8.5"}
                          fontWeight="800"
                          fill={
                            isOrigin
                              ? "#6ee7b7"
                              : isRec
                                ? "#fde047"
                                : "#f8fafc"
                          }
                          stroke="#05080f"
                          strokeWidth="2.5"
                          paintOrder="stroke"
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
                내 위치 / 실제 최단 경로
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-full bg-amberforge-400" />
                추천 구역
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

          {/* Selected Zone Detail Card + Real Route Steps */}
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
                  {activeRouteIds.length >= 2 && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-jade-500/40 bg-jade-500/15 px-2.5 py-1 text-xs font-bold text-jade-300">
                      <Navigation size={12} />
                      실제 {activeRouteIds.length - 1}홉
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

              {activeRouteIds.length >= 2 && (
                <div className="rounded-lg border border-jade-500/30 bg-jade-500/5 px-3 py-2 text-[11px] text-slate-200">
                  <strong className="text-jade-300">최단 이동 경로:</strong>{" "}
                  {activeRouteIds
                    .map((id) => WORLD_ZONE_BY_ID.get(id)?.name ?? id)
                    .join(" → ")}
                </div>
              )}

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
