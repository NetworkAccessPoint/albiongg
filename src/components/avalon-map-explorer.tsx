"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Map as MapIcon,
  Network,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import avalonMapsData from "@/lib/albion/avalon-maps.json";
import { AvalonPortalWorkspace } from "./avalon-portal-workspace";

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
  if (tier === 8)
    return "border-slate-200/50 bg-slate-100/15 text-slate-100";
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

/** Deterministic pseudo-random helper per zone ID so each zone has a consistent schematic layout */
function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function AvalonZoneSchematic({
  zone,
  large = false,
}: {
  zone: AvalonZone;
  large?: boolean;
}) {
  const rand = seededRand(zone.id * 97 + zone.tier * 13);
  const tierColor =
    zone.tier === 8 ? "#e2e8f0" : zone.tier === 6 ? "#f59e0b" : "#38bdf8";

  // Build POI markers for chests, dungeons, and gathering spots
  const pois: Array<{
    key: string;
    label: string;
    color: string;
    bg: string;
    x: number;
    y: number;
  }> = [];

  const rawPois: Array<{ label: string; color: string; bg: string }> = [];
  if (zone.largeGold > 0)
    rawPois.push({ label: `황금(대)×${zone.largeGold}`, color: "#fef08a", bg: "#854d0e" });
  if (zone.smallGold > 0)
    rawPois.push({ label: `황금(소)×${zone.smallGold}`, color: "#fcd34d", bg: "#78350f" });
  if (zone.rare > 0)
    rawPois.push({ label: `파랑×${zone.rare}`, color: "#7dd3fc", bg: "#0c4a6e" });
  if (zone.common > 0)
    rawPois.push({ label: `초록×${zone.common}`, color: "#6ee7b7", bg: "#064e3b" });
  if (zone.dungeons > 0)
    rawPois.push({ label: `던전×${zone.dungeons}`, color: "#d8b4fe", bg: "#4c1d95" });
  if (zone.hide > 0)
    rawPois.push({ label: `가죽×${zone.hide}`, color: "#fdba74", bg: "#7c2d12" });
  if (zone.ore > 0)
    rawPois.push({ label: `광석×${zone.ore}`, color: "#cbd5e1", bg: "#334155" });
  if (zone.fiber > 0)
    rawPois.push({ label: `섬유×${zone.fiber}`, color: "#86efac", bg: "#14532d" });
  if (zone.wood > 0)
    rawPois.push({ label: `목재×${zone.wood}`, color: "#fde68a", bg: "#713f12" });
  if (zone.stone > 0)
    rawPois.push({ label: `암석×${zone.stone}`, color: "#e2e8f0", bg: "#475569" });

  // Place POIs neatly in an elliptical ring around center
  const count = rawPois.length;
  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2 + (rand() - 0.5) * 0.25;
    const rx = 104 + (rand() - 0.5) * 16;
    const ry = 54 + (rand() - 0.5) * 12;
    pois.push({
      key: `${zone.id}-${i}`,
      ...rawPois[i],
      x: Math.round(160 + Math.cos(angle) * rx),
      y: Math.round(92 + Math.sin(angle) * ry),
    });
  }

  // Portal gate positions on outer perimeter
  const gates = [
    { x: 160, y: 14 },
    { x: 304, y: 92 },
    { x: 160, y: 170 },
    { x: 16, y: 92 },
  ];

  return (
    <svg
      viewBox="0 0 320 184"
      className={`w-full rounded-lg border border-obsidian-800 bg-[#0b0f19] ${
        large ? "h-[360px]" : "h-36"
      }`}
      role="img"
      aria-label={`${zone.name} 전술 구역 지도`}
    >
      <defs>
        <radialGradient id={`bg-${zone.id}`} cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor={tierColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0b0f19" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle Avalon grid & aura */}
      <rect width="320" height="184" fill={`url(#bg-${zone.id})`} />
      <ellipse
        cx="160"
        cy="92"
        rx="126"
        ry="68"
        fill="none"
        stroke={tierColor}
        strokeOpacity="0.18"
        strokeDasharray="4 4"
      />
      <ellipse
        cx="160"
        cy="92"
        rx="74"
        ry="40"
        fill="none"
        stroke={tierColor}
        strokeOpacity="0.14"
      />

      {/* Ancient stone roads connecting gates to center */}
      <path
        d="M 16 92 Q 90 78 160 92 T 304 92 M 160 14 Q 174 52 160 92 T 160 170"
        fill="none"
        stroke={tierColor}
        strokeOpacity="0.35"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Portal gate rings */}
      {gates.map((g, idx) => (
        <g key={idx}>
          <circle
            cx={g.x}
            cy={g.y}
            r="6"
            fill="#0b0f19"
            stroke="#38bdf8"
            strokeWidth="1.8"
          />
          <circle cx={g.x} cy={g.y} r="2.2" fill="#7dd3fc" />
        </g>
      ))}

      {/* Center Hub / HO Sanctuary */}
      <circle
        cx="160"
        cy="92"
        r={zone.isHo ? 22 : 16}
        fill={zone.isHo ? "#064e3b" : "#111827"}
        stroke={zone.isHo ? "#34d399" : tierColor}
        strokeWidth="1.8"
      />
      <text
        x="160"
        y={zone.isHo ? "89" : "95"}
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill={zone.isHo ? "#6ee7b7" : tierColor}
      >
        {zone.isHo ? "HO" : `T${zone.tier}`}
      </text>
      {zone.isHo && (
        <text
          x="160"
          y="101"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          fill="#a7f3d0"
        >
          은신처
        </text>
      )}

      {/* POI badges */}
      {pois.map((p) => (
        <g key={p.key}>
          <line
            x1="160"
            y1="92"
            x2={p.x}
            y2={p.y}
            stroke={p.color}
            strokeOpacity="0.22"
            strokeWidth="1"
          />
          <rect
            x={p.x - 28}
            y={p.y - 9}
            width="56"
            height="18"
            rx="5"
            fill={p.bg}
            stroke={p.color}
            strokeOpacity="0.65"
            strokeWidth="1"
          />
          <text
            x={p.x}
            y={p.y + 3}
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="700"
            fill={p.color}
          >
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function AvalonMapExplorer({
  initialMapId,
}: {
  initialMapId?: string | null;
}) {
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

  const [selectedZone, setSelectedZone] = useState<AvalonZone | null>(null);

  const [savedIds, setSavedIds] = useState<number[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(SAVED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [route, setRoute] = useState<RouteStop[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(ROUTE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [copiedRoute, setCopiedRoute] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds));
    } catch {}
  }, [savedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROUTE_KEY, JSON.stringify(route));
    } catch {}
  }, [route]);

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
          b.largeGold * 3 +
          b.smallGold -
          (a.largeGold * 3 + a.smallGold) ||
          b.tier - a.tier
        );
      }
      if (sortBy === "gather") {
        const gA = a.hide + a.ore + a.fiber + a.wood + a.stone;
        const gB = b.hide + b.ore + b.fiber + b.wood + b.stone;
        return gB - gA || b.tier - a.tier;
      }
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return b.tier - a.tier || b.largeGold - a.largeGold || a.name.localeCompare(b.name);
    });
  }, [query, tierFilter, hoOnly, chestFilter, resourceFilter, sortBy]);

  const pageSize = 24;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const slice = filtered.slice(page * pageSize, (page + 1) * pageSize);

  function toggleSave(id: number) {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev].slice(0, 12),
    );
  }

  function addToRoute(z: AvalonZone) {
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
    await navigator.clipboard.writeText(discordRouteText).catch(() => {});
    setCopiedRoute(true);
    setTimeout(() => setCopiedRoute(false), 2500);
  }

  function openZoneModal(z: AvalonZone) {
    setSelectedZone(z);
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
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <p className="text-xs tracking-[.22em] text-amberforge-400">
          ALBION · ROADS OF AVALON MAPPER
        </p>
        <h1 className="my-3 text-3xl font-extrabold text-slate-50">
          아발론의 길 지도 · 실시간 길드 포탈 맵
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
          아발론의 길 전체 <strong>400개 구역</strong>(T4 96 · T6 274 · T8 30)
          도감과 <strong>실시간 길드 공유 포탈 그래프</strong>, 최단 탈출 경로(Way
          Out), 디스코드 웹훅 전송 및 <code>&lt;t:unix:R&gt;</code> 타이머를
          지원합니다.
        </p>
      </section>

      {/* Main Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-obsidian-800 pb-3">
        <button
          type="button"
          onClick={() => setMainTab("workspace")}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            mainTab === "workspace"
              ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
              : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
          }`}
        >
          <Network className="h-4 w-4" />
          실시간 포탈 맵 (길드 공유 · 그래프)
        </button>
        <button
          type="button"
          onClick={() => setMainTab("directory")}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            mainTab === "directory"
              ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
              : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
          }`}
        >
          <MapIcon className="h-4 w-4" />
          아발론 구역 도감 (400개)
        </button>
      </div>

      {mainTab === "workspace" && (
        <AvalonPortalWorkspace
          initialMapId={initialMapId}
          externalAddZone={externalAddZone}
          onClearExternalAdd={() => setExternalAddZone(null)}
        />
      )}

      {mainTab === "directory" && (
        <>

      {/* Route Builder & Discord Portal Timetag Panel */}
      <section className="panel-surface space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Compass className="h-4 w-4 text-amberforge-400" />
              포탈 경로 플래너 · 디스코드 타이머 ({route.length}개 구역)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              아래 구역 카드에서 <strong>+ 경로</strong>를 누르면 아발론 루트가
              이어지며, 포탈 남은 시간을 설정해 디스코드 타임스탬프로 복사할 수
              있습니다.
            </p>
          </div>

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
                onClick={() => setRoute([])}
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
                    <span className="mr-1 font-bold text-amberforge-400">→</span>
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
                    onClick={() =>
                      setRoute((prev) => prev.filter((x) => x.uid !== stop.uid))
                    }
                    className="ml-1 text-slate-500 hover:text-crimson-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-obsidian-800 bg-obsidian-950/70 px-3 py-2 font-mono text-[11px] text-slate-400 break-all">
              {discordRouteText}
            </div>
          </div>
        )}
      </section>

      {/* Saved Favorite Zones */}
      {savedZones.length > 0 && (
        <section className="panel-surface space-y-2.5 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-amberforge-300">
            <Star className="h-3.5 w-3.5 fill-amberforge-400 text-amberforge-400" />
            즐겨찾기한 아발론 구역 ({savedZones.length})
          </p>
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
        </section>
      )}

      {/* Search & Multi-Filter Bar */}
      <section className="panel-surface space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder="구역명 부분 검색 (예: ce av → Cetitos - Avixnum, setent, otatrom)"
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
            />
          </div>

          <select
            aria-label="정렬"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as "tier" | "gold" | "gather" | "name");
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

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Tier pills */}
          {(["all", 8, 6, 4] as const).map((t) => (
            <button
              key={String(t)}
              type="button"
              onClick={() => {
                setTierFilter(t);
                setPage(0);
              }}
              className={`rounded-lg border px-3 py-1.5 font-bold ${
                tierFilter === t
                  ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                  : "border-obsidian-700 bg-obsidian-950 text-slate-300"
              }`}
            >
              {t === "all" ? "전체 티어 (400)" : `T${t}`}
            </button>
          ))}

          <span className="mx-1 text-slate-700">|</span>

          <button
            type="button"
            onClick={() => {
              setHoOnly((v) => !v);
              setPage(0);
            }}
            className={`rounded-lg border px-3 py-1.5 font-bold ${
              hoOnly
                ? "border-jade-400 bg-jade-500/20 text-jade-300"
                : "border-obsidian-700 bg-obsidian-950 text-slate-300"
            }`}
          >
            은신처(HO) 구역만
          </button>

          <select
            aria-label="상자 필터"
            value={chestFilter}
            onChange={(e) => {
              setChestFilter(
                e.target.value as
                  | "all"
                  | "largeGold"
                  | "smallGold"
                  | "rare"
                  | "dungeons",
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
                  | "all"
                  | "hide"
                  | "ore"
                  | "fiber"
                  | "wood"
                  | "stone",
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

          <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
            검색 결과 <strong className="text-slate-100">{filtered.length}</strong>개
          </span>
        </div>
      </section>

      {/* Zone Cards Grid */}
      {slice.length === 0 ? (
        <div className="panel-surface p-10 text-center text-sm text-slate-400">
          조건에 일치하는 아발론 구역이 없습니다. 필터를 완화해 보세요.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

                  {/* Inline Watermark-Free Zone Map Preview */}
                  <button
                    type="button"
                    onClick={() => openZoneModal(z)}
                    className="block w-full transition hover:opacity-95"
                    title="클릭하여 크게 보기"
                  >
                    <AvalonZoneSchematic zone={z} />
                  </button>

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
                      경로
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
            onClick={() => setPage((p) => p - 1)}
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
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 disabled:opacity-40"
          >
            다음
          </button>
        </div>
      )}

      {/* Zone Map Modal */}
      {selectedZone && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"
          onClick={() => setSelectedZone(null)}
        >
          <div
            className="panel-surface max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-obsidian-800 pb-3">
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
                <h2 className="mt-1 text-xl font-extrabold text-slate-50">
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
                  경로에 추가
                </button>
                <button
                  type="button"
                  aria-label="닫기"
                  onClick={() => setSelectedZone(null)}
                  className="rounded-lg border border-obsidian-700 p-1.5 text-slate-400 hover:text-slate-100"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Watermark-free Tactical Map */}
            <div className="overflow-hidden rounded-xl border border-obsidian-700 bg-obsidian-950 p-2">
              <AvalonZoneSchematic zone={selectedZone} large />
            </div>

            {/* Zone Details Summary */}
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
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
              <div className="flex items-center justify-between rounded-xl border border-obsidian-800 bg-obsidian-950 p-3">
                <span className="text-slate-400">출처: AlbionMaps</span>
                <a
                  href={`https://www.albionmaps.com.br/maps/${selectedZone.id}-${selectedZone.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-amberforge-400 hover:underline"
                >
                  원본 보기 <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Similar Zones (from AvalonTracker) */}
            {similarZones.length > 0 && (
              <div className="space-y-2 border-t border-obsidian-800 pt-3">
                <p className="text-xs font-bold text-slate-300">
                  비슷한 아발론 구역 (같은 T{selectedZone.tier} · 유사한 자원/상자 구성)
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
                        황금 {sz.largeGold + sz.smallGold} · 파랑 {sz.rare} · 던전{" "}
                        {sz.dungeons}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
