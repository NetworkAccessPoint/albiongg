"use client";

import { usePageReturn } from "./use-page-return";

import Link from "next/link";
import { flushSync } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Castle, Flag, Pickaxe, Skull, Tent, Maximize, Minimize,
  Compass,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  outlandsPoint, outlandsScale, royalTiles,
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
  {
    id: "solo_fame",
    label: "오픈월드 솔로 명성 파밍",
    hint: "근거리 고효율 몹 파밍",
  },
  {
    id: "safe_farm",
    label: "안전 파밍 (비풀룻)",
    hint: "블루·옐로존 사망 손실 없음",
  },
  {
    id: "high_tier_bz",
    label: "고티어 블랙존 (T7~T8)",
    hint: "최상위 명성·보물·성",
  },
  {
    id: "gather_ore",
    label: "채집: 광석 (산·고원)",
    hint: "광석 주요/보통 지대",
  },
  {
    id: "gather_wood",
    label: "채집: 목재 (숲·늪)",
    hint: "목재 주요/보통 지대",
  },
  {
    id: "gather_fiber",
    label: "채집: 섬유 (늪·스텝)",
    hint: "섬유 주요/보통 지대",
  },
  {
    id: "gather_hide",
    label: "채집: 가죽 (스텝·숲)",
    hint: "가죽 주요/보통 지대",
  },
  {
    id: "gather_stone",
    label: "채집: 석재 (고원·산)",
    hint: "석재 주요/보통 지대",
  },
  {
    id: "small_pvp",
    label: "소규모 PvP · 밀수꾼 아지트",
    hint: "레드·블랙존 교전·보급",
  },
  {
    id: "faction_war",
    label: "세력 전쟁 (팩션전)",
    hint: "로얄 옐로·레드 전초기지",
  },
];

const PVP_STYLE: Record<
  ZonePvpColor,
  { label: string; fill: string; badge: string }
> = {
  city: {
    label: "도시/거점",
    fill: "#f59e0b",
    badge: "bg-amberforge-500/20 text-amberforge-300",
  },
  blue: {
    label: "블루존",
    fill: "#38bdf8",
    badge: "bg-sky-500/20 text-sky-300",
  },
  yellow: {
    label: "옐로존",
    fill: "#eab308",
    badge: "bg-yellow-500/20 text-yellow-300",
  },
  red: {
    label: "레드존",
    fill: "#ef4444",
    badge: "bg-crimson-500/20 text-crimson-300",
  },
  black: {
    label: "블랙존",
    fill: "#c084fc",
    badge: "bg-purple-500/20 text-purple-300",
  },
};

const landmarks = [
  { key: "성 (Castle)", label: "성", icon: Castle },
  { key: "성 전초기지", label: "전초기지", icon: Flag },
  { key: "밀수꾼의 아지트", label: "밀수꾼", icon: Tent },
  { key: "풍부한 자원 지대", label: "자원 지대", icon: Pickaxe },
  { key: "월드 보스", label: "월드 보스", icon: Skull },
];
const terrainTiles = Array.from({ length: 30 }, (_, i) => {
  const x = 1 + (i % 6), y = Math.floor(i / 6);
  return { src: `/game-assets/world/outlands/${x}_${y}.webp`, ...outlandsPoint(x * 128 - 512, 512 - y * 128) };
});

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

function matchesZone(z: WorldZoneDetail, q: string) {
  return (
    z.name.toLowerCase().includes(q) ||
    (CITY_ICON_BY_NAME[z.name] && z.nearestCity.includes(q)) ||
    z.region.toLowerCase().includes(q)
  );
}

function scoreZoneForContent(
  zone: WorldZoneDetail,
  hops: number,
  content: DesiredContent,
  risk: "safe" | "red" | "black",
): { score: number; hops: number; reason: string } | null {
  if (zone.pvp === "city") return null;
  if (risk === "safe" && (zone.pvp === "red" || zone.pvp === "black"))
    return null;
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

export function WorldMapExplorer({initial=""}:{initial?:string}) {
  const target=WORLD_ZONE_BY_ID.get(initial);
  const [mode, setMode] = useState<"recommend" | "explore" | null>(target?"explore":null);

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
  const [search, setSearch] = useState(target?.name??"");
  const [pvpFilter, setPvpFilter] = useState<ZonePvpColor | "all">("all");
  const [tierFilter, setTierFilter] = useState<number | "all">("all");
  const [biomeFilter, setBiomeFilter] = useState<ZoneBiome | "all">("all");
  const [resourceFilter, setResourceFilter] = useState<ResourceType | "all">(
    "all",
  );

  const [continentView, setContinentView] = useState<
    "all" | "royal" | "outlands"
  >(target?"all":"royal");
  const [landmark, setLandmark] = useState("");
  const LandmarkIcon = landmarks.find(item => item.key === landmark)?.icon;
  const mapPanel = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const fullscreenButton = useRef<HTMLButtonElement>(null);

  const showDetailsOnExit = useRef(false);

  function exitMap() {
    if (document.fullscreenElement === mapPanel.current) {
      void document.exitFullscreen().catch(() => setFullscreen(false));
    } else {
      setFullscreen(false);
    }
  }

  function openMap() {
    const panel = mapPanel.current;
    if (!panel) return;
    setFullscreen(true);
    // The fixed panel also works when iOS or an embedded browser denies fullscreen.
    if (document.fullscreenEnabled && panel.requestFullscreen) {
      void panel.requestFullscreen().catch(() => {});
    }
  }

  useEffect(() => {
    if (!fullscreen) return;
    const button = fullscreenButton.current;
    const background: HTMLElement[] = [];
    for (let el = mapPanel.current; el && el !== document.body; el = el.parentElement) {
      for (const sibling of el.parentElement?.children ?? []) {
        if (sibling !== el && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          background.push(sibling);
        }
      }
    }
    button?.focus({ preventScroll: true });
    const onChange = () => {
      if (document.fullscreenElement !== mapPanel.current) setFullscreen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") exitMap();
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("keydown", onKey);
    return () => {
      for (const el of background) el.inert = false;
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("keydown", onKey);
      if (showDetailsOnExit.current) {
        showDetailsOnExit.current = false;
        document.getElementById("zone-details")?.scrollIntoView();
      } else {
        button?.focus({ preventScroll: true });
      }
    };
  }, [fullscreen]);

  useEffect(() => {
    const frame = viewport.current;
    if (!frame) return;
    let x = 0.5, y = 0.5;
    const remember = () => {
      x = (frame.scrollLeft + frame.clientWidth / 2) / frame.scrollWidth;
      y = (frame.scrollTop + frame.clientHeight / 2) / frame.scrollHeight;
    };
    const observer = new ResizeObserver(() => {
      frame.scrollTo(frame.scrollWidth * x - frame.clientWidth / 2,
        frame.scrollHeight * y - frame.clientHeight / 2);
    });
    observer.observe(frame);
    frame.addEventListener("scroll", remember);
    return () => {
      observer.disconnect();
      frame.removeEventListener("scroll", remember);
    };
  }, []);

  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const frame = viewport.current;
    const svg = frame?.querySelector("svg");
    if (!frame || !svg) return;
    let delta = 0;
    let lastWheel = 0;
    function onWheel(event: WheelEvent) {
      if (!frame || !svg || !event.deltaY || event.ctrlKey || event.metaKey || drag.current) return;
      const direction = Math.sign(event.deltaY);
      if ((zoom === 1 && direction > 0) || (zoom === 4 && direction < 0)) return;
      event.preventDefault();
      // Accumulate small trackpad deltas so each pixel doesn't trigger a zoom step.
      if (event.timeStamp - lastWheel > 180 || Math.sign(delta) !== direction) delta = 0;
      lastWheel = event.timeStamp;
      delta += event.deltaY * (event.deltaMode === 0 ? 1 : 40);
      if (Math.abs(delta) < 40) return;
      const rect = frame.getBoundingClientRect();
      const x = event.clientX - rect.left - frame.clientLeft;
      const y = event.clientY - rect.top - frame.clientTop;
      const bounds = svg.getBoundingClientRect();
      const u = (event.clientX - bounds.left) / bounds.width;
      const v = (event.clientY - bounds.top) / bounds.height;
      flushSync(() => setZoom(Math.max(1, Math.min(4, zoom - direction * 0.25))));
      frame.scrollTo(u * svg.clientWidth - x, v * svg.clientHeight - y);
    }
    frame.addEventListener("wheel", onWheel, { passive: false });
    return () => frame.removeEventListener("wheel", onWheel);
  }, [zoom]);

  useEffect(() => {
    const frame = viewport.current;
    const svg = frame?.querySelector("svg");
    if (!frame || !svg) return;

    let start: { x: number; y: number; distance: number; left: number; top: number; scale: number } | null = null;
    let scale = 1;
    const handleTouch = (event: TouchEvent) => {
      const touches = Array.from(event.touches).filter(t => frame.contains(t.target as Node));
      const [a, b] = touches;
      const moving = event.type === "touchmove";
      // Rebase when a finger lifts so the remaining finger can pan without a jump.
      if (!moving && start?.distance) setZoom(scale);
      if (!a || event.type === "touchcancel") {
        start = null;
        return;
      }
      if (b && event.cancelable) event.preventDefault();
      const rect = frame.getBoundingClientRect();
      const x = (a.clientX + (b ?? a).clientX) / 2 - rect.left - frame.clientLeft;
      const y = (a.clientY + (b ?? a).clientY) / 2 - rect.top - frame.clientTop;
      if (!moving) {
        if (!start) dragged.current = false;
        if (b) dragged.current = true;
        scale = Number(svg.style.getPropertyValue("--map-scale"));
        const bounds = svg.getBoundingClientRect();
        start = {
          x, y, scale, left: rect.left + frame.clientLeft - bounds.left, top: rect.top + frame.clientTop - bounds.top,
          distance: b ? Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) : 0,
        };
        return;
      }
      if (!start || (!b && start.scale === 1)) return;
      if (!b && event.cancelable) event.preventDefault();
      if (b && start.distance) {
        const ratio = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / start.distance;
        scale = Math.max(1, Math.min(4, Math.round(start.scale * ratio * 100) / 100));
        // Resize only the SVG during a pinch instead of re-rendering hundreds of zones.
        svg.style.setProperty("--map-scale", String(scale));
      } else if (!dragged.current && Math.hypot(x - start.x, y - start.y) < 4) {
        return;
      }
      dragged.current = true;
      frame.scrollTo((start.left + start.x) * scale / start.scale - x,
        (start.top + start.y) * scale / start.scale - y);
    };
    const events = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
    for (const type of events) frame.addEventListener(type, handleTouch, { passive: false });
    return () => {
      for (const type of events) frame.removeEventListener(type, handleTouch);
    };
  }, []);

  const [avoid, setAvoid] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [storageError, setStorageError] = useState(false);
  const storageKey = "albiongg:world:routes";
  useEffect(() => {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      if (Array.isArray(value)) setSaved(value.filter(v => typeof v === "string" &&
        v.split("|").slice(0,2).every(id => WORLD_ZONE_BY_ID.has(id))));
    } catch { setStorageError(true); }
  }, []);
  function toggleSaved(key: string) {
    const next = saved.includes(key) ? saved.filter(v => v !== key) : [key, ...saved];
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSaved(next);
      setStorageError(false);
    } catch { setStorageError(true); }
  }

  const [selectedId, setSelectedId] = useState<string | null>(target?.id??null);

  usePageReturn("agg:world", { originId, desiredContent, risk, mode, search, pvpFilter, tierFilter, biomeFilter, resourceFilter, continentView, landmark, selectedId, avoid }, saved => {
    setOriginId(saved.originId);
    setDesiredContent(saved.desiredContent);
    setRisk(saved.risk);
    setMode(saved.mode);
    setSearch(saved.search);
    setPvpFilter(saved.pvpFilter);
    setTierFilter(saved.tierFilter);
    setBiomeFilter(saved.biomeFilter);
    setResourceFilter(saved.resourceFilter);
    setContinentView(saved.continentView);
    setLandmark(saved.landmark);
    setSelectedId(saved.selectedId);
    setAvoid(saved.avoid);
  });
  const originZone = useMemo(
    () => WORLD_ZONE_BY_ID.get(originId) ?? WORLD_MAP_ZONES[0],
    [originId],
  );

  // Real BFS hop distances from current location
  const hopsFromOrigin = useMemo(
    () =>
      originZone
        ? computeAllHopsFrom(originZone.id)
        : new Map<string, number>(),
    [originZone],
  );

  const originMatches = useMemo(() => {
    const q = originSearch.trim().toLowerCase();
    if (!q) return [];
    return WORLD_MAP_ZONES.filter((z) => matchesZone(z, q))
      .sort(
        (a, b) =>
          Number(Boolean(CITY_ICON_BY_NAME[b.name])) -
          Number(Boolean(CITY_ICON_BY_NAME[a.name])),
      )
      .slice(0, 8);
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
      if (q && !matchesZone(z, q)) return false;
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
    () => (selectedId ? (WORLD_ZONE_BY_ID.get(selectedId) ?? null) : null),
    [selectedId],
  );

  // Real BFS shortest path between origin and selected zone
  const activeRouteIds = useMemo(() => {
    if (!originZone || !selectedZone || originZone.id === selectedZone.id)
      return [];
    return findShortestWorldPath(originZone.id, selectedZone.id, avoid) ?? [];
  }, [originZone, selectedZone, avoid]);
  const routeKey = [originId, selectedId, Number(avoid)].join("|");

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

  // Paint settlement labels above regular nodes, keeping those nodes clickable.
  const paintedZones = useMemo(() => [
    ...visibleZones.filter(z => z.pvp !== "city"),
    ...visibleZones.filter(z => z.pvp === "city"),
  ], [visibleZones]);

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

  function selectZone(zone: WorldZoneDetail) {
    setSelectedId(zone.id);
    setContinentView(zone.continent === "아웃랜드" ? "outlands" : "royal");
    setZoom(1);
    requestAnimationFrame(() =>
      mapPanel.current?.scrollIntoView({ block: "start" }),
    );
  }
  function changeZoom(next: number) {
    const frame = viewport.current;
    if (!frame || next === zoom) return;
    const focus =
      selectedZone && visibleZones.includes(selectedZone)
        ? getXY(selectedZone)
        : null;
    const x = focus
      ? focus.x / svgW
      : (frame.scrollLeft + frame.clientWidth / 2) / frame.scrollWidth;
    const y = focus
      ? focus.y / svgH
      : (frame.scrollTop + frame.clientHeight / 2) / frame.scrollHeight;
    setZoom(next);
    requestAnimationFrame(() =>
      frame.scrollTo(
        frame.scrollWidth * x - frame.clientWidth / 2,
        frame.scrollHeight * y - frame.clientHeight / 2,
      ),
    );
  }

  return (
    <div className="atlas space-y-4">
      <section className="frontier build-banner">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1>월드맵</h1>
          <div className="flex gap-3 text-xs font-bold text-amberforge-300">
            <Link href="/mobs">몬스터 도감 ↗</Link>
            <Link href="/events">이벤트 ↗</Link>
          </div>
        </div>
        <p className="text-sm text-slate-200">
          {WORLD_MAP_ZONES.length}개 구역 · 출발지와 목적지를 선택해 경로를
          확인하세요.
        </p>
      </section>

      <div
        id="world-tools"
        className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2"
      >
        <div className="grid w-full sm:w-auto grid-cols-2 gap-1.5 rounded-xl border border-obsidian-800 bg-obsidian-950 p-1 text-xs">
          <button
            type="button"
            aria-expanded={mode === "recommend"}
            onClick={() => setMode(mode === "recommend" ? null : "recommend")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 min-h-10 font-bold transition ${
              mode === "recommend"
                ? "bg-amberforge-500 text-obsidian-950"
                : "text-slate-300 hover:text-slate-100"
            }`}
          >
            <Sparkles size={14} />내 위치 기반 추천
          </button>
          <button
            type="button"
            aria-expanded={mode === "explore"}
            onClick={() => setMode(mode === "explore" ? null : "explore")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 min-h-10 font-bold transition ${
              mode === "explore"
                ? "bg-amberforge-500 text-obsidian-950"
                : "text-slate-300 hover:text-slate-100"
            }`}
          >
            <Compass size={14} />
            구역 필터 탐색
          </button>
        </div>

        <span className="text-xs text-slate-300">
          출발지{" "}
          <strong className="text-amberforge-300">{originZone?.name}</strong>
          {selectedZone && <> → {selectedZone.name}</>}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={avoid}
          onChange={e => setAvoid(e.target.checked)} />경로에서 레드존·블랙존 제외</label>
        <details className="max-w-full">
          <summary className="cursor-pointer py-2 text-amberforge-300">저장한 구역·경로 ({saved.length})</summary>
          {!saved.length && <p>구역을 선택하면 즐겨찾기와 경로 저장을 사용할 수 있습니다.</p>}
          {saved.map(key => {
            const [from,to,safe] = key.split("|");
            const label = WORLD_ZONE_BY_ID.get(from)?.name + (to ? " → " + WORLD_ZONE_BY_ID.get(to)?.name + (safe === "1" ? " · 위험 회피" : "") : "");
            return <div key={key} className="flex items-center gap-3 border-t border-obsidian-800">
              <button type="button" className="min-h-10 text-left text-jade-300" onClick={() => {
                if (to) { setOriginId(from); setAvoid(safe === "1"); }
                selectZone(WORLD_ZONE_BY_ID.get(to || from)!);
              }}>{label}</button>
              <button type="button" className="min-h-10 shrink-0" aria-label={label+" 삭제"} onClick={() => toggleSaved(key)}>삭제</button>
            </div>;
          })}
        </details>
        {storageError && <span role="alert">브라우저 저장 권한을 확인하세요.</span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        {mode && (
          <aside className="panel-surface min-w-0 p-3 lg:col-span-5">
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
                      aria-label="출발지 검색"
                      placeholder="도시·구역 검색 (예: 마트록)"
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setOriginSearch("");
                      }}
                      className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-1.5 pl-8 pr-3 text-xs text-slate-100"
                    />
                    {originSearch.trim() && !originMatches.length && (
                      <p role="status" className="text-xs text-slate-300">
                        출발지를 찾을 수 없습니다.
                      </p>
                    )}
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
                                z.continent === "아웃랜드"
                                  ? "outlands"
                                  : "royal",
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
                      const found = WORLD_MAP_ZONES.find(
                        (z) => z.name === name,
                      );
                      if (!found) return null;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            setOriginId(found.id);
                            setOriginSearch("");
                            setContinentView(
                              found.continent === "아웃랜드"
                                ? "outlands"
                                : "royal",
                            );
                          }}
                          className={`rounded border px-2 min-h-8 text-[11px] font-semibold ${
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
                  <label
                    className="block text-xs text-slate-400"
                    htmlFor="activity"
                  >
                    ② 원하는 콘텐츠
                  </label>
                  <select
                    id="activity"
                    className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 p-2 text-sm"
                    value={desiredContent}
                    onChange={(e) =>
                      setDesiredContent(e.target.value as DesiredContent)
                    }
                  >
                    {CONTENT_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-400">
                    {CONTENT_OPTIONS.find((c) => c.id === desiredContent)?.hint}
                  </p>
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
                        aria-pressed={risk === id}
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
                          aria-pressed={selectedId === rec.zone.id}
                          onClick={() => selectZone(rec.zone)}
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
                    aria-label="구역 검색"
                    placeholder="도시·구역·지역명 검색"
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
                        e.target.value === "all"
                          ? "all"
                          : Number(e.target.value),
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

                <div className="flex items-center justify-between">
                  <strong role="status" className="text-amberforge-300">
                    {filteredZones.length}개 구역
                  </strong>
                  <button
                    className="min-h-9"
                    onClick={() => {
                      setSearch("");
                      setPvpFilter("all");
                      setTierFilter("all");
                      setBiomeFilter("all");
                      setResourceFilter("all");
                    }}
                  >
                    필터 초기화
                  </button>
                </div>
                <div
                  role="region"
                  aria-label="구역 목록"
                  className="max-h-80 space-y-1 overflow-y-auto pr-1"
                >
                  {!filteredZones.length && (
                    <p className="p-4 text-center">일치하는 구역이 없습니다.</p>
                  )}
                  {filteredZones.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      aria-pressed={selectedId === z.id}
                      onClick={() => selectZone(z)}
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
        )}
        <div
          className={
            mode
              ? "min-w-0 space-y-4 lg:col-span-7"
              : "min-w-0 space-y-4 lg:col-span-12"
          }
        >
          <section
            ref={mapPanel}
            id="world-map"
            data-expanded={fullscreen}
            aria-label="월드맵 보기"
            role={fullscreen ? "dialog" : undefined}
            aria-modal={fullscreen || undefined}
            className="panel-surface scroll-mt-20 space-y-3 p-2 sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="grid grid-cols-3 gap-1 max-sm:w-full">
                {(
                  [
                    ["all", "전체"],
                    ["royal", "로얄 대륙"],
                    ["outlands", "아웃랜드"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    aria-pressed={continentView === id}
                    className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 py-2 font-bold text-slate-300 aria-pressed:border-amberforge-400 aria-pressed:bg-amberforge-500/20 aria-pressed:text-amberforge-300"
                    onClick={() => {
                      setContinentView(id);
                      setZoom(1);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 max-sm:w-full">
                <span className="mr-auto px-2 text-slate-300">
                  {visibleZones.length}개 구역
                </span>
                <button
                  type="button"
                  aria-label="축소"
                  disabled={zoom === 1}
                  onClick={() => changeZoom(Math.max(1, zoom - 0.5))}
                  className="rounded border border-obsidian-700 p-3 text-slate-300 hover:text-white"
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  aria-label="배율 초기화"
                  className="min-h-10 w-14 font-bold text-amberforge-300"
                  onClick={() => setZoom(1)}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="확대"
                  disabled={zoom === 4}
                  onClick={() => changeZoom(Math.min(4, zoom + 0.5))}
                  className="rounded border border-obsidian-700 p-3 text-slate-300 hover:text-white"
                >
                  <ZoomIn size={13} />
                </button>
                <button
                  ref={fullscreenButton}
                  type="button"
                  aria-label={fullscreen ? "전체화면 종료" : "지도 전체화면"}
                  title={fullscreen ? "전체화면 종료" : "지도 전체화면"}
                  onClick={fullscreen ? exitMap : openMap}
                  className="ml-1 rounded border border-amberforge-400/50 bg-amberforge-400/10 p-3 text-amberforge-300 hover:bg-amberforge-400/20"
                >
                  {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
                </button>
              </div>
            </div>

            {continentView !== "royal" && (
              <div role="group" aria-label="아웃랜드 주요 지점" className="flex flex-wrap items-center gap-1.5">
                {landmarks.map(({ key, label, icon: Icon }) => (
                  <button key={key} type="button" aria-pressed={landmark === key}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 text-xs text-slate-300 aria-pressed:border-amberforge-400 aria-pressed:bg-amberforge-500/15 aria-pressed:text-amberforge-300"
                    onClick={() => setLandmark(landmark === key ? "" : key)}>
                    <Icon size={14} />{label}
                  </button>
                ))}
              </div>
            )}
            <div className="map-stage">
            <div
              ref={viewport}
              onPointerDown={(e) => {
                if (e.pointerType !== "mouse" || e.button !== 0) return;
                dragged.current = false;
                if (zoom === 1) return;
                const frame = e.currentTarget;
                const target = e.target as Element;
                if (target === frame && !fullscreen) return;
                target.setPointerCapture(e.pointerId);
                drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: frame.scrollLeft, top: frame.scrollTop };
              }}
              onPointerMove={(e) => {
                const start = drag.current;
                if (!start || start.id !== e.pointerId) return;
                const dx = e.clientX - start.x;
                const dy = e.clientY - start.y;
                if (!dragged.current && Math.hypot(dx, dy) < 4) return;
                dragged.current = true;
                e.currentTarget.scrollTo(start.left - dx, start.top - dy);
              }}
              onLostPointerCapture={(e) => {
                if (drag.current?.id === e.pointerId) drag.current = null;
              }}
              onClickCapture={(e) => {
                if (dragged.current) e.stopPropagation();
              }}
              onDragStart={(e) => e.preventDefault()}
              style={{
                touchAction: zoom === 1 && !fullscreen ? "pan-y" : "none",
                aspectRatio: svgW / svgH,
                maxWidth: fullscreen ? undefined : `${(68 * svgW) / svgH}dvh`,
              }}
              className={`mx-auto w-full select-none overflow-auto rounded-xl border border-obsidian-800 bg-[#0d1821] ${zoom > 1 ? "cursor-grab active:cursor-grabbing active:[&_*]:cursor-grabbing" : ""}`}
            >
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                aria-label="월드맵"
                style={{
                  "--map-scale": zoom,
                  "--map-ratio": svgW / svgH,
                } as React.CSSProperties}
                className="block"
              >
                {(continentView === "royal" || continentView === "all") && (
                  <g>
                    <clipPath id="royal-clip">
                      <rect x="0" y="0" width="512" height="580" />
                    </clipPath>
                    <g clipPath="url(#royal-clip)" pointerEvents="none">
                      {royalTiles.map(({ src, rx, ry, size }) => (
                        <image key={src} href={src} x={rx} y={ry} preserveAspectRatio="none"
                          width={size + 0.25} height={size + 0.25} />
                      ))}
                    </g>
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

                {continentView !== "royal" && (
                  <svg x={continentView === "all" ? 530 : 0} y={continentView === "all" ? 20 : 0}
                    width="540" height="540" viewBox="0 0 540 540" overflow="hidden" pointerEvents="none">
                    <rect width="540" height="540" fill="#121f25" />
                    <clipPath id="outlands-terrain"><rect width="540" height="495" /></clipPath>
                    <g clipPath="url(#outlands-terrain)">
                      {terrainTiles.map(({ src, ox, oy }) => (
                        <image key={src} href={src} x={ox} y={oy} preserveAspectRatio="none"
                          width={128 * outlandsScale + 0.25} height={128 * outlandsScale + 0.25} />
                      ))}
                    </g>
                    {continentView === "all" && (
                      <text x="270" y="24" textAnchor="middle" fontSize="13" fontWeight="800" fill="#e2e8f0">
                        아웃랜드 (OUTLANDS)
                      </text>
                    )}
                  </svg>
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
                {paintedZones.map((z) => {
                  const pos = getXY(z);
                  const isOrigin = originZone?.id === z.id;
                  const isSelected = selectedId === z.id;
                  const isRec = mode === "recommend" && recIds.has(z.id);
                  const isFiltered =
                    mode === "explore" && filteredIds.has(z.id);
                  const isOnRoute = activeRouteIds.includes(z.id);
                  const isPortal = z.name.includes("Portal");
                  const isRest = z.name.includes("Rest");
                  const highlighted = z.continent === "아웃랜드" && z.pois.includes(landmark);
                  const dimmed =
                    (landmark && z.continent === "아웃랜드" && !highlighted && z.pvp !== "city") ||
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
                      opacity={dimmed && !isSelected && !isOrigin && !isOnRoute ? 0.32 : 1}
                    >
                      <title>{`${z.name} · T${z.tier} ${PVP_STYLE[z.pvp].label} ${z.pois.join(" · ")}`}</title>
                      {isSelected && (
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={15}
                          fill="none"
                          stroke="#ffe199"
                          strokeWidth={2}
                        />
                      )}
                      {highlighted && LandmarkIcon ? (
                        <g transform={`translate(${pos.x} ${pos.y})`}>
                          <circle r="7" fill="#24190b" stroke="#fbbf24" strokeWidth="1" />
                          <LandmarkIcon x={-4.5} y={-4.5} size={9} color="#fde68a" />
                        </g>
                      ) : CITY_ICON_BY_NAME[z.name] ? (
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
                          stroke={
                            isSelected || isOnRoute ? "#ffffff" : "#0b0f19"
                          }
                          strokeWidth={isSelected || isOrigin ? 2 : 0.9}
                        />
                      )}
                      {(z.pvp === "city" ||
                        isOrigin ||
                        isSelected ||
                        isRec) && (
                        <text
                          x={pos.x}
                          y={pos.y - r - 4}
                          pointerEvents="none"
                          textAnchor="middle"
                          fontSize={z.pvp === "city" ? "9" : "8.5"}
                          fontWeight="800"
                          fill={
                            isOrigin ? "#6ee7b7" : isRec ? "#fde047" : "#f8fafc"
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
              </svg>
            </div>
            </div>

            {selectedZone && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <h2 className="font-bold text-amberforge-300">
                  {selectedZone.name}
                </h2>
                <a href="#zone-details" onClick={(e) => {
                    if (fullscreen) {
                      e.preventDefault();
                      showDetailsOnExit.current = true;
                      exitMap();
                    }
                  }} className="py-2 text-xs text-jade-300">
                  {activeRouteIds.length > 1 &&
                    activeRouteIds.length - 1 + "홉 · "}
                  상세 경로 ↓
                </a>
              </div>
            )}
            {!fullscreen && <>
            <p className="text-center text-xs text-slate-300">
              <span className="hidden sm:inline">휠로 확대·축소하고, 확대된 지도를 드래그해 이동하세요.</span>
              <span className="sm:hidden">두 손가락으로 확대·축소하고, 한 손가락으로 이동하세요.</span>
            </p>
              <p className="text-xs text-slate-400">
                {continentView !== "royal" && landmark && <strong className="mr-2 text-amberforge-300">
                  {WORLD_MAP_ZONES.filter(z => z.continent === "아웃랜드" && z.pois.includes(landmark)).length}개 구역
                </strong>}
                구역·지점 <a className="underline" href="https://github.com/ao-data/ao-bin-dumps/blob/d277a5cf8a76535f1dccadbf35b36350ae2665aa/cluster/world.xml">Albion Online 게임 데이터</a>
                {" · "}지형 <a className="underline" href="https://www.albiononlinebuilds.com/maps/world">Albion Online Builds</a>
              </p>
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
              {continentView !== "outlands" && (
                <>
                  <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-sky-400" />블루존</span>
                  <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-yellow-400" />옐로존</span>
                  <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-crimson-400" />레드존</span>
                </>
              )}
              {continentView !== "royal" && Object.entries(TIER_DOT_COLOR).map(([tier, color]) => (
                <span key={tier} className="inline-flex items-center gap-1">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
                  T{tier}
                </span>
              ))}
            </div>
            </>}
          </section>

          {/* Selected Zone Detail Card + Real Route Steps */}
          {selectedZone && (
            <section
              id="zone-details"
              className="panel-surface scroll-mt-20 space-y-3 p-4"
            >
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
                  <p className="mt-1 text-lg font-extrabold text-slate-50">
                    {selectedZone.name}
                  </p>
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
                    onClick={() => {
                      setOriginId(selectedZone.id);
                      setOriginSearch("");
                      setMode("recommend");
                      document.getElementById("world-tools")?.scrollIntoView();
                    }}
                    className="rounded-lg border border-amberforge-500/40 bg-amberforge-500/10 px-2.5 py-1 text-xs font-semibold text-amberforge-300 hover:bg-amberforge-500/20"
                  >
                    여기를 내 위치로 설정
                  </button>
                </div>
              </div>

              <a
                href="#world-tools"
                className="inline-block py-1 text-xs text-amberforge-300"
              >
                ↑ 지도 및 검색으로 돌아가기
              </a>
              <div className="flex flex-wrap gap-4 text-sm text-amberforge-300">
                <button className="min-h-10" aria-pressed={saved.includes(selectedZone.id)} onClick={() => toggleSaved(selectedZone.id)}>
                  {saved.includes(selectedZone.id) ? "즐겨찾기 해제" : "구역 즐겨찾기"}
                </button>
                {activeRouteIds.length > 1 && <button className="min-h-10" aria-pressed={saved.includes(routeKey)}
                  onClick={() => toggleSaved(routeKey)}>{saved.includes(routeKey) ? "저장 경로 삭제" : "이 경로 저장"}</button>}
              </div>
              {activeRouteIds.length === 0 && (
                <p className="text-sm">
                  {selectedId === originId
                    ? "현재 출발지입니다."
                    : avoid ? "레드존과 블랙존을 제외하면 갈 수 없습니다. 경로 제외 옵션을 해제하거나 목적지를 바꿔보세요." : "연결된 이동 경로가 없습니다."}
                </p>
              )}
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
