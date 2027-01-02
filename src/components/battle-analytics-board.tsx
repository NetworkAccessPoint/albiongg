"use client";

import { itemSearchText } from "@/lib/albion/item-search";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Flame,
  Heart,
  Search,
  Shield,
  Skull,
  Swords,
  Users,
  X,
} from "lucide-react";
import { BattleReplay } from "@/components/battle-replay";
import type {
  BattleAnalyticsResult,
  BattleGroupRow,
  BattleMvpCard,
  BattlePlayerRow,
  BattleRole,
  BattleSideSummary,
  BattleTimelineBucket,
  DetailedKillItem,
  GearSlotIcon,
  PlayerGear6,
} from "@/lib/albion/battle-analytics";
import type { AlbionRegion } from "@/lib/albion/types";

const ROLES: BattleRole[] = [
  "탱커",
  "힐러",
  "지원",
  "원딜",
  "근딜",
  "변신·기타",
];

function fmtCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("ko-KR");
}

function SideBadge({ side }: { side: "A" | "B" | "C" }) {
  if (side === "A") {
    return (
      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
        A
      </span>
    );
  }
  if (side === "B") {
    return (
      <span className="rounded bg-crimson-500/20 px-1.5 py-0.5 text-[10px] font-bold text-crimson-300">
        B
      </span>
    );
  }
  return (
    <span className="rounded bg-slate-500/20 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
      C
    </span>
  );
}

function MiniGearSlot({
  slot,
  size = 24,
  label,
}: {
  slot: GearSlotIcon | null;
  size?: number;
  label: string;
}) {
  if (!slot) {
    return (
      <div
        title={`${label}: 없음`}
        style={{ width: size, height: size }}
        className="grid shrink-0 place-items-center rounded border border-obsidian-800 bg-obsidian-950/60 text-[9px] text-slate-700"
      >
        ·
      </div>
    );
  }
  return (
    <div
      title={`${label} (${slot.tierLabel})`}
      style={{ width: size, height: size }}
      className="relative shrink-0 overflow-hidden rounded border border-obsidian-700 bg-obsidian-950"
    >
      <Image
        unoptimized
        src={`https://render.albiononline.com/v1/item/${slot.icon}.png?size=64`}
        alt={label}
        width={size}
        height={size}
      />
      {slot.tierLabel && size >= 28 && (
        <span className="absolute bottom-0 right-0 rounded-tl bg-black/80 px-0.5 text-[8px] font-bold leading-tight text-amberforge-300">
          {slot.tierLabel}
        </span>
      )}
    </div>
  );
}

function Gear6Strip({ gear, size = 24 }: { gear: PlayerGear6; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      <MiniGearSlot slot={gear.mainHand} size={size} label="주무기" />
      <MiniGearSlot slot={gear.offHand} size={size} label="보조무기" />
      <MiniGearSlot slot={gear.head} size={size} label="머리" />
      <MiniGearSlot slot={gear.armor} size={size} label="갑옷" />
      <MiniGearSlot slot={gear.shoes} size={size} label="신발" />
      <MiniGearSlot slot={gear.cape} size={size} label="망토" />
    </div>
  );
}

function SideComparisonBanner({ sides }: { sides: BattleSideSummary[] }) {
  const sideA = sides.find((s) => s.side === "A");
  const sideB = sides.find((s) => s.side === "B");
  const sideC = sides.find((s) => s.side === "C");
  if (!sideA || !sideB) return null;

  const metrics = [
    {
      label: "참가 인원",
      a: sideA.players,
      b: sideB.players,
      fmtA: `${sideA.players}명`,
      fmtB: `${sideB.players}명`,
    },
    {
      label: "처치 (킬)",
      a: sideA.kills,
      b: sideB.kills,
      fmtA: `${sideA.kills}킬`,
      fmtB: `${sideB.kills}킬`,
    },
    {
      label: "총 킬 명성",
      a: sideA.fame,
      b: sideB.fame,
      fmtA: fmtCompact(sideA.fame),
      fmtB: fmtCompact(sideB.fame),
    },
    {
      label: "평균 IP",
      a: sideA.avgIp ?? 0,
      b: sideB.avgIp ?? 0,
      fmtA: sideA.avgIp ? `${sideA.avgIp} IP` : "—",
      fmtB: sideB.avgIp ? `${sideB.avgIp} IP` : "—",
    },
  ];

  const aWon =
    sideA.kills > sideB.kills ||
    (sideA.kills === sideB.kills && sideA.fame >= sideB.fame);

  return (
    <section className="rounded-xl border border-obsidian-700 bg-obsidian-950/90 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs font-extrabold text-sky-300">
              진영 A
            </span>
            {aWon && (
              <span className="rounded bg-jade-500/20 px-2 py-0.5 text-[10px] font-bold text-jade-300">
                우세
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-xs font-semibold text-slate-200">
            {sideA.topGroups.join(", ")}
          </p>
        </div>

        <span className="text-sm font-black tracking-widest text-slate-500">
          VS
        </span>

        <div className="min-w-0 flex-1 text-right">
          <div className="flex items-center justify-end gap-2">
            {!aWon && (
              <span className="rounded bg-jade-500/20 px-2 py-0.5 text-[10px] font-bold text-jade-300">
                우세
              </span>
            )}
            <span className="rounded bg-crimson-500/20 px-2 py-0.5 text-xs font-extrabold text-crimson-300">
              진영 B
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-semibold text-slate-200">
            {sideB.topGroups.join(", ")}
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        {metrics.map((m) => {
          const sum = Math.max(1, m.a + m.b);
          const pctA = Math.round((m.a / sum) * 100);
          return (
            <div key={m.label} className="space-y-1 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sky-300">{m.fmtA}</span>
                <span className="text-[11px] text-slate-400">{m.label}</span>
                <span className="font-bold text-crimson-300">{m.fmtB}</span>
              </div>
              <div className="flex h-2 overflow-hidden rounded-full bg-obsidian-800">
                <div
                  className="bg-sky-400 transition-all"
                  style={{ width: `${pctA}%` }}
                />
                <div
                  className="bg-crimson-400 transition-all"
                  style={{ width: `${100 - pctA}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {sideC && sideC.players > 0 && (
        <p className="mt-3 border-t border-obsidian-800 pt-2.5 text-[11px] text-slate-400">
          제3세력 / 기타: {sideC.players}명 · {sideC.kills}킬 ·{" "}
          {sideC.topGroups.join(", ")}
        </p>
      )}
    </section>
  );
}

function KillTimelineChart({
  timeline,
  durationMinutes,
}: {
  timeline: BattleTimelineBucket[];
  durationMinutes: number;
}) {
  if (timeline.length < 2) return null;

  const W = 680;
  const H = 170;
  const pad = 18;
  const maxCum = Math.max(1, ...timeline.map((b) => Math.max(b.cumA, b.cumB)));
  const maxBar = Math.max(
    1,
    ...timeline.map((b) => b.sideAKills + b.sideBKills),
  );

  const lineA = timeline
    .map((b, i) => {
      const x = pad + (i / (timeline.length - 1)) * (W - pad * 2);
      const y = H - pad - (b.cumA / maxCum) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const lineB = timeline
    .map((b, i) => {
      const x = pad + (i / (timeline.length - 1)) * (W - pad * 2);
      const y = H - pad - (b.cumB / maxCum) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const barW = Math.max(4, (W - pad * 2) / timeline.length - 2);

  return (
    <section className="rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
          <Activity className="h-4 w-4 text-amberforge-400" />
          시간대별 교전 흐름 (총 {durationMinutes}분)
        </h3>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1 text-sky-300">
            <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
            진영 A 누적 킬
          </span>
          <span className="inline-flex items-center gap-1 text-crimson-300">
            <span className="inline-block h-2 w-2 rounded-full bg-crimson-400" />
            진영 B 누적 킬
          </span>
          <span className="text-slate-500">막대: 분당 킬 폭증 구간</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full">
        {/* Per-minute intensity bars */}
        {timeline.map((b, i) => {
          const x =
            pad + (i / (timeline.length - 1)) * (W - pad * 2) - barW / 2;
          const hA = (b.sideAKills / maxBar) * ((H - pad * 2) * 0.45);
          const hB = (b.sideBKills / maxBar) * ((H - pad * 2) * 0.45);
          return (
            <g key={b.minute} opacity={0.32}>
              <rect
                x={x}
                y={H - pad - hA}
                width={barW / 2}
                height={hA}
                fill="#38bdf8"
              />
              <rect
                x={x + barW / 2}
                y={H - pad - hB}
                width={barW / 2}
                height={hB}
                fill="#f43f5e"
              />
            </g>
          );
        })}

        {/* Cumulative kill lines */}
        <polyline
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={lineA}
        />
        <polyline
          fill="none"
          stroke="#f43f5e"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={lineB}
        />
      </svg>

      <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
        <span>{timeline[0].label}</span>
        <span>{timeline[Math.floor(timeline.length / 2)]?.label}</span>
        <span>{timeline[timeline.length - 1].label}</span>
      </div>
    </section>
  );
}

function MvpHighlight({
  label,
  card,
  region,
  accentClass,
  borderClass,
  icon,
  suffix = "",
}: {
  label: string;
  card: BattleMvpCard | null;
  region: AlbionRegion;
  accentClass: string;
  borderClass: string;
  icon: React.ReactNode;
  suffix?: string;
}) {
  return (
    <div
      className={`rounded-xl border bg-obsidian-950/80 p-3.5 ${borderClass}`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        {icon}
        <span>{label}</span>
      </div>
      {card ? (
        <div className="mt-2 flex items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-obsidian-700 bg-obsidian-900">
            {card.weaponIcon ? (
              <Image
                unoptimized
                src={`https://render.albiononline.com/v1/item/${card.weaponIcon}.png?size=96`}
                alt={card.playerName}
                width={44}
                height={44}
              />
            ) : (
              <Shield className="h-4 w-4 text-slate-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <Link
              href={`/characters/${region}/${encodeURIComponent(card.playerName)}`}
              className="block truncate text-sm font-extrabold text-slate-50 hover:text-amberforge-300"
            >
              {card.playerName}
            </Link>
            <p className="truncate text-[11px] text-slate-400">
              {card.alliance ? `[${card.alliance}] ` : ""}
              {card.guild}
            </p>
            <p
              className={`mt-0.5 text-base font-extrabold tabular-nums ${accentClass}`}
            >
              {fmtCompact(card.value)}
              {suffix}
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-slate-500">기록 없음</p>
      )}
    </div>
  );
}

type GroupSortKey = "players" | "kills" | "deaths" | "kd" | "avgIp" | "fame";

function GroupBreakdownTable({
  title,
  rows,
  showAlliance,
}: {
  title: string;
  rows: BattleGroupRow[];
  showAlliance?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<GroupSortKey>("players");
  const [page, setPage] = useState(0);
  const pageSize = 8;

  const sorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...rows]
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          (r.alliance?.toLowerCase().includes(q) ?? false),
      )
      .sort((a, b) => (b[sortKey] ?? 0) - (a[sortKey] ?? 0));
  }, [rows, query, sortKey]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const slice = sorted.slice(page * pageSize, (page + 1) * pageSize);

  const th = (k: GroupSortKey, label: string) => (
    <th className="py-2 pr-2 text-right">
      <button
        type="button"
        onClick={() => {
          setSortKey(k);
          setPage(0);
        }}
        className={`hover:text-amberforge-300 ${
          sortKey === k ? "font-extrabold text-amberforge-300" : ""
        }`}
      >
        {label}
      </button>
    </th>
  );

  return (
    <div className="rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-slate-100">
          {title} ({rows.length})
        </h3>
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          aria-label={title + " 검색"}
          placeholder="이름 검색"
          className="w-36 rounded-md border border-obsidian-700 bg-obsidian-900 px-2.5 py-1 text-xs text-slate-100"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-obsidian-800 text-[11px] text-slate-400">
              <th className="py-2 pr-2">진영 · 이름</th>
              {showAlliance && <th className="py-2 pr-2">연합</th>}
              {th("players", "인원")}
              {th("kills", "킬")}
              {th("deaths", "데스")}
              {th("kd", "K/D")}
              {th("avgIp", "IP")}
              {th("fame", "명성")}
            </tr>
          </thead>
          <tbody className="divide-y divide-obsidian-800/70 tabular-nums">
            {slice.map((r) => (
              <tr key={r.name} className="hover:bg-obsidian-900/60">
                <td className="max-w-[150px] py-2 pr-2 font-semibold text-slate-100">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <SideBadge side={r.side} />
                    <span className="truncate">{r.name}</span>
                  </span>
                </td>
                {showAlliance && (
                  <td className="py-2 pr-2 text-slate-400">
                    {r.alliance || "—"}
                  </td>
                )}
                <td className="py-2 pr-2 text-right font-bold text-sky-300">
                  {r.players}
                </td>
                <td className="py-2 pr-2 text-right font-bold text-crimson-400">
                  {r.kills}
                </td>
                <td className="py-2 pr-2 text-right text-slate-300">
                  {r.deaths}
                </td>
                <td className="py-2 pr-2 text-right text-slate-200">
                  {r.kd.toFixed(1)}
                </td>
                <td className="py-2 pr-2 text-right text-slate-300">
                  {r.avgIp ?? "—"}
                </td>
                <td className="py-2 text-right font-semibold text-amberforge-300">
                  {fmtCompact(r.fame)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="mt-2.5 flex items-center justify-end gap-2 text-[11px] text-slate-400">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="rounded border border-obsidian-700 px-2 py-0.5 disabled:opacity-40"
          >
            이전
          </button>
          <span>
            {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-obsidian-700 px-2 py-0.5 disabled:opacity-40"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}

type PlayerSortKey =
  "kills" | "assists" | "deaths" | "kd" | "damage" | "heal" | "ip" | "killFame";

export function BattleAnalyticsBoard({
  region,
  analytics,
  single,
}: {
  region: AlbionRegion;
  analytics: BattleAnalyticsResult;
  /** The one battle on screen, or null for a merged report. */
  single: { battleId: number; totalKills: number } | null;
}) {
  // Composition selector
  const [compGroup, setCompGroup] = useState("all");
  const [compRole, setCompRole] = useState<BattleRole>("탱커");

  // Player leaderboard controls
  const [playerQuery, setPlayerQuery] = useState("");
  const [guildFilter, setGuildFilter] = useState("all");
  const [sideFilter, setSideFilter] = useState<"all" | "A" | "B" | "C">("all");
  const [playerSort, setPlayerSort] = useState<PlayerSortKey>("kills");
  const [playerPage, setPlayerPage] = useState(0);
  const [copiedRoster, setCopiedRoster] = useState(false);

  // Killboard detail modal
  const [selectedKill, setSelectedKill] = useState<DetailedKillItem | null>(
    null,
  );
  const [killSort, setKillSort] = useState<"fame" | "time">("fame");

  const maxDmg = useMemo(
    () => Math.max(1, ...analytics.players.map((p) => p.damage)),
    [analytics.players],
  );
  const maxHeal = useMemo(
    () => Math.max(1, ...analytics.players.map((p) => p.heal)),
    [analytics.players],
  );

  const compPlayers = useMemo(() => {
    if (compGroup === "all") return analytics.players;
    if (compGroup.startsWith("side:")) {
      const s = compGroup.slice(5);
      return analytics.players.filter((p) => p.side === s);
    }
    if (compGroup.startsWith("alliance:")) {
      const a = compGroup.slice(9);
      return analytics.players.filter((p) => (p.alliance || "무연합") === a);
    }
    if (compGroup.startsWith("guild:")) {
      const g = compGroup.slice(6);
      return analytics.players.filter((p) => p.guild === g);
    }
    return analytics.players;
  }, [analytics.players, compGroup]);

  const roleCounts = useMemo(() => {
    const counts: Record<BattleRole, number> = {
      탱커: 0,
      힐러: 0,
      지원: 0,
      원딜: 0,
      근딜: 0,
      "변신·기타": 0,
    };
    for (const p of compPlayers) counts[p.role]++;
    return counts;
  }, [compPlayers]);

  const roleWeapons = useMemo(() => {
    const map = new Map<
      string,
      { code: string; icon: string | null; name: string; count: number }
    >();
    for (const p of compPlayers) {
      if (p.role !== compRole) continue;
      const key = p.weaponCode ?? "unknown";
      const prev = map.get(key);
      if (prev) prev.count++;
      else
        map.set(key, {
          code: key,
          icon: p.weaponIcon,
          name: p.weaponName,
          count: 1,
        });
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [compPlayers, compRole]);

  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    return [...analytics.players]
      .filter((p) => {
        if (guildFilter !== "all" && p.guild !== guildFilter) return false;
        if (sideFilter !== "all" && p.side !== sideFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.guild.toLowerCase().includes(q) ||
          itemSearchText(p.weaponName).includes(q)
        );
      })
      .sort((a, b) => (b[playerSort] ?? 0) - (a[playerSort] ?? 0));
  }, [analytics.players, playerQuery, guildFilter, sideFilter, playerSort]);

  const pPageSize = 15;
  const pTotalPages = Math.max(
    1,
    Math.ceil(filteredPlayers.length / pPageSize),
  );
  const pSlice: BattlePlayerRow[] = filteredPlayers.slice(
    playerPage * pPageSize,
    (playerPage + 1) * pPageSize,
  );

  const sortedKillFeed = useMemo(() => {
    const list = [...analytics.killFeed];
    if (killSort === "time") {
      return list.sort(
        (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp),
      );
    }
    return list.sort((a, b) => b.killFame - a.killFame);
  }, [analytics.killFeed, killSort]);

  async function handleCopyPlayers() {
    const text = filteredPlayers
      .map(
        (p) =>
          `[${p.side}] ${p.name}\t${p.guild}\t${p.weaponName}\tIP:${p.ip ?? "-"}\tK:${p.kills}/A:${p.assists}/D:${p.deaths}\tDMG:${p.damage}\tHEAL:${p.heal}`,
      )
      .join("\n");
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedRoster(true);
    setTimeout(() => setCopiedRoster(false), 2500);
  }

  const pTh = (k: PlayerSortKey, label: string) => (
    <th className="py-2.5 pr-3 text-right">
      <button
        type="button"
        onClick={() => {
          setPlayerSort(k);
          setPlayerPage(0);
        }}
        className={`hover:text-amberforge-300 ${
          playerSort === k ? "font-extrabold text-amberforge-300" : ""
        }`}
      >
        {label}
      </button>
    </th>
  );

  return (
    <div id="overview" className="space-y-6">
      {/* Side A vs Side B Coalition Comparison */}
      <SideComparisonBanner sides={analytics.sides} />

      {/* Replay for one battle, kill timeline chart for merged battles */}
      {single ? (
        <BattleReplay
          key={single.battleId}
          analytics={analytics}
          totalKills={single.totalKills}
        />
      ) : (
        <KillTimelineChart
          timeline={analytics.timeline}
          durationMinutes={analytics.durationMinutes}
        />
      )}

      {/* 4 MVP Highlight Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MvpHighlight
          label="최다 처치 (TOP KILLS)"
          card={analytics.mvps.topKills}
          region={region}
          accentClass="text-crimson-400"
          borderClass="border-crimson-500/35"
          icon={<Swords className="h-3.5 w-3.5 text-crimson-400" />}
          suffix=" 킬"
        />
        <MvpHighlight
          label="최다 딜량 (TOP DAMAGE)"
          card={analytics.mvps.topDamage}
          region={region}
          accentClass="text-purple-400"
          borderClass="border-purple-500/35"
          icon={<Flame className="h-3.5 w-3.5 text-purple-400" />}
        />
        <MvpHighlight
          label="최다 힐량 (TOP HEAL)"
          card={analytics.mvps.topHeal}
          region={region}
          accentClass="text-jade-400"
          borderClass="border-jade-500/35"
          icon={<Heart className="h-3.5 w-3.5 text-jade-400" />}
        />
        <MvpHighlight
          label="최고가 데스 (TOP DEATH FAME)"
          card={analytics.mvps.topDeathFame}
          region={region}
          accentClass="text-amberforge-300"
          borderClass="border-obsidian-600"
          icon={<Skull className="h-3.5 w-3.5 text-slate-300" />}
        />
      </div>

      {/* Alliance & Guild Breakdown Tables */}
      <div id="standings" className="grid gap-4 lg:grid-cols-2">
        <GroupBreakdownTable title="연합별 성적" rows={analytics.alliances} />
        <GroupBreakdownTable
          title="길드별 성적"
          rows={analytics.guilds}
          showAlliance
        />
      </div>

      {/* Role & Weapon Composition Summary */}
      <section
        id="composition"
        className="rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4 sm:p-5"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Users className="h-4 w-4 text-amberforge-400" />
              역할별 무기 조합
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              진영·연합·길드별로 탱커·힐러·지원·딜러 비중과 무기 구성을
              확인하세요.
            </p>
          </div>
          <select
            aria-label="조합 분석 대상"
            value={compGroup}
            onChange={(e) => setCompGroup(e.target.value)}
            className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-100"
          >
            <option value="all">
              전체 참가자 ({analytics.players.length}명)
            </option>
            <optgroup label="진영별">
              {analytics.sides.map((s) => (
                <option key={`s:${s.side}`} value={`side:${s.side}`}>
                  {s.label} ({s.players}명)
                </option>
              ))}
            </optgroup>
            <optgroup label="연합별">
              {analytics.alliances.map((a) => (
                <option key={`a:${a.name}`} value={`alliance:${a.name}`}>
                  [{a.name}] ({a.players}명)
                </option>
              ))}
            </optgroup>
            <optgroup label="길드별">
              {analytics.guilds.map((g) => (
                <option key={`g:${g.name}`} value={`guild:${g.name}`}>
                  {g.name} ({g.players}명)
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {ROLES.map((r) => {
              const cnt = roleCounts[r];
              const pct =
                compPlayers.length > 0 ? (cnt / compPlayers.length) * 100 : 0;
              const active = compRole === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCompRole(r)}
                  className={`w-full rounded-lg border px-3 py-2 text-left transition ${
                    active
                      ? "border-amberforge-400 bg-amberforge-500/15"
                      : "border-obsidian-800 bg-obsidian-900/60 hover:border-obsidian-600"
                  }`}
                >
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-slate-100">{r}</span>
                    <span className="tabular-nums text-slate-300">
                      <b>{cnt}명</b> ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-obsidian-800">
                    <div
                      className="h-full rounded-full bg-amberforge-400"
                      style={{ width: `${Math.max(cnt > 0 ? 4 : 0, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-obsidian-800 bg-obsidian-900/50 p-4 lg:col-span-7">
            <p className="mb-3 text-xs font-bold text-amberforge-300">
              {compRole} 무기 구성 ({roleCounts[compRole]}명)
            </p>
            {roleWeapons.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                해당 역할군으로 확인된 인원이 없습니다.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {roleWeapons.map((w) => (
                  <div
                    key={w.code}
                    className="flex items-center gap-2.5 rounded-lg border border-obsidian-800 bg-obsidian-950/80 p-2"
                  >
                    <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-obsidian-700 bg-obsidian-900">
                      {w.icon ? (
                        <Image
                          unoptimized
                          src={`https://render.albiononline.com/v1/item/${w.icon}.png?size=64`}
                          alt={w.name}
                          width={40}
                          height={40}
                        />
                      ) : (
                        <Shield className="h-4 w-4 text-slate-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-100">
                        {w.name}
                      </p>
                      <p className="text-xs font-extrabold text-amberforge-300 tabular-nums">
                        × {w.count}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Player Leaderboard with 6-slot Gear + DMG/HEAL Progress Bars + Assists */}
      <section
        id="ranking"
        className="rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4 sm:p-5"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="text-sm font-extrabold text-slate-100">
            플레이어 랭킹 ({filteredPlayers.length}명)
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={playerQuery}
                onChange={(e) => {
                  setPlayerQuery(e.target.value);
                  setPlayerPage(0);
                }}
                aria-label="플레이어·무기 검색"
                placeholder="플레이어·무기 검색"
                className="w-40 rounded-lg border border-obsidian-700 bg-obsidian-900 py-1.5 pl-8 pr-2.5 text-xs text-slate-100"
              />
            </div>

            <select
              aria-label="진영 필터"
              value={sideFilter}
              onChange={(e) => {
                setSideFilter(e.target.value as "all" | "A" | "B" | "C");
                setPlayerPage(0);
              }}
              className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-2.5 py-1.5 text-xs text-slate-100"
            >
              <option value="all">전체 진영</option>
              <option value="A">진영 A</option>
              <option value="B">진영 B</option>
              <option value="C">제3세력</option>
            </select>

            <select
              aria-label="길드 필터"
              value={guildFilter}
              onChange={(e) => {
                setGuildFilter(e.target.value);
                setPlayerPage(0);
              }}
              className="max-w-[150px] rounded-lg border border-obsidian-700 bg-obsidian-900 px-2.5 py-1.5 text-xs text-slate-100"
            >
              <option value="all">전체 길드</option>
              {analytics.guilds.map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name} ({g.players})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleCopyPlayers}
              className="inline-flex items-center gap-1 rounded-lg border border-amberforge-500/40 bg-amberforge-500/10 px-3 py-1.5 text-xs font-semibold text-amberforge-300 hover:bg-amberforge-500/20"
            >
              {copiedRoster ? <Check size={13} /> : <Copy size={13} />}
              {copiedRoster ? "명단 복사됨!" : "참가자 명단 복사"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-obsidian-800 text-[11px] text-slate-400">
                <th className="py-2.5 pr-3">플레이어 / 길드</th>
                <th className="py-2.5 pr-3">6슬롯 장비</th>
                {pTh("ip", "IP")}
                {pTh("damage", "DMG")}
                {pTh("heal", "HEAL")}
                {pTh("kills", "킬")}
                {pTh("assists", "어시")}
                {pTh("deaths", "데스")}
                {pTh("killFame", "킬 명성")}
              </tr>
            </thead>
            <tbody className="divide-y divide-obsidian-800/70 tabular-nums">
              {pSlice.map((p) => (
                <tr key={p.id} className="hover:bg-obsidian-900/60">
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-1.5">
                      <SideBadge side={p.side} />
                      <div className="min-w-0">
                        <Link
                          href={`/characters/${region}/${encodeURIComponent(p.name)}`}
                          className="block max-w-[130px] truncate font-bold text-slate-100 hover:text-amberforge-300"
                        >
                          {p.name}
                        </Link>
                        <p className="max-w-[130px] truncate text-[10px] text-slate-400">
                          {p.alliance ? `[${p.alliance}] ` : ""}
                          {p.guild}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-2 pr-3">
                    <Gear6Strip gear={p.gear} size={26} />
                  </td>
                  <td className="py-2 pr-3 text-right text-slate-200">
                    {p.ip ?? "—"}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {p.damage > 0 ? (
                      <div className="ml-auto w-20 space-y-0.5">
                        <p className="font-semibold text-purple-300">
                          {fmtCompact(p.damage)}
                        </p>
                        <div className="h-1 overflow-hidden rounded-full bg-obsidian-800">
                          <div
                            className="h-full bg-purple-400"
                            style={{
                              width: `${Math.max(4, (p.damage / maxDmg) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    {p.heal > 0 ? (
                      <div className="ml-auto w-20 space-y-0.5">
                        <p className="font-semibold text-jade-400">
                          {fmtCompact(p.heal)}
                        </p>
                        <div className="h-1 overflow-hidden rounded-full bg-obsidian-800">
                          <div
                            className="h-full bg-jade-400"
                            style={{
                              width: `${Math.max(4, (p.heal / maxHeal) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right font-bold text-crimson-400">
                    {p.kills}
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold text-sky-300">
                    {p.assists}
                  </td>
                  <td className="py-2 pr-3 text-right text-slate-300">
                    {p.deaths}
                  </td>
                  <td className="py-2 text-right font-semibold text-amberforge-300">
                    {p.killFame > 0 ? fmtCompact(p.killFame) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pTotalPages > 1 && (
          <div className="mt-3 flex items-center justify-end gap-2 text-xs text-slate-400">
            <button
              type="button"
              disabled={playerPage === 0}
              onClick={() => setPlayerPage((p) => p - 1)}
              className="rounded border border-obsidian-700 px-2.5 py-1 disabled:opacity-40"
            >
              이전
            </button>
            <span>
              {playerPage + 1} / {pTotalPages}
            </span>
            <button
              type="button"
              disabled={playerPage + 1 >= pTotalPages}
              onClick={() => setPlayerPage((p) => p + 1)}
              className="rounded border border-obsidian-700 px-2.5 py-1 disabled:opacity-40"
            >
              다음
            </button>
          </div>
        )}
      </section>

      {/* Clickable Detailed Killboard */}
      {sortedKillFeed.length > 0 && (
        <section
          id="killboard"
          className="rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
                <Skull className="h-4 w-4 text-amberforge-400" />
                주요 킬보드 로그 ({sortedKillFeed.length}건 · 클릭하여 풀장비
                비교)
              </h3>
            </div>
            <div className="flex gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setKillSort("fame")}
                className={`rounded-md border px-2.5 py-1 font-semibold ${
                  killSort === "fame"
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-900 text-slate-400"
                }`}
              >
                고가 명성순
              </button>
              <button
                type="button"
                onClick={() => setKillSort("time")}
                className={`rounded-md border px-2.5 py-1 font-semibold ${
                  killSort === "time"
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-900 text-slate-400"
                }`}
              >
                최신순
              </button>
            </div>
          </div>

          <div className="max-h-96 divide-y divide-obsidian-800/70 overflow-y-auto">
            {sortedKillFeed.slice(0, 40).map((k) => (
              <button
                key={k.eventId}
                type="button"
                onClick={() => setSelectedKill(k)}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-2 py-2.5 text-left text-xs transition hover:bg-obsidian-900/70"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <MiniGearSlot
                    slot={k.killer.gear.mainHand}
                    size={26}
                    label="킬러 무기"
                  />
                  <span className="font-bold text-jade-400">
                    {k.killer.name}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    ({k.killer.guild})
                  </span>
                  <Swords className="h-3 w-3 shrink-0 text-slate-500" />
                  <MiniGearSlot
                    slot={k.victim.gear.mainHand}
                    size={26}
                    label="희생자 무기"
                  />
                  <span className="font-bold text-crimson-400">
                    {k.victim.name}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    ({k.victim.guild})
                  </span>
                </div>

                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-[11px] text-slate-400">
                    어시 {k.assistCount}명
                  </span>
                  <span className="font-bold text-amberforge-300">
                    {fmtCompact(k.killFame)} 명성
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(k.timestamp).toLocaleTimeString("ko-KR", {
                      timeZone: "Asia/Seoul",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      hour12: false,
                    })}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Kill Detail Modal */}
      {selectedKill && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
          onClick={() => setSelectedKill(null)}
        >
          <div
            className="panel-surface max-h-[85vh] w-full max-w-2xl space-y-4 overflow-y-auto p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-obsidian-800 pb-3">
              <div>
                <p className="text-xs font-bold text-amberforge-400">
                  KILL #{selectedKill.eventId} ·{" "}
                  {fmtCompact(selectedKill.killFame)} 킬 명성
                </p>
                <p className="text-[11px] text-slate-400">
                  {new Date(selectedKill.timestamp).toLocaleString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}{" "}
                  KST
                </p>
              </div>
              <button
                type="button"
                aria-label="닫기"
                onClick={() => setSelectedKill(null)}
                className="rounded-lg border border-obsidian-700 p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-jade-500/30 bg-jade-500/5 p-3.5">
                <p className="text-[11px] font-bold text-jade-400">
                  KILLER (처치)
                </p>
                <Link
                  href={`/characters/${region}/${encodeURIComponent(selectedKill.killer.name)}`}
                  className="block text-base font-extrabold text-slate-50 hover:text-amberforge-300"
                >
                  {selectedKill.killer.name}
                </Link>
                <p className="text-xs text-slate-400">
                  {selectedKill.killer.alliance
                    ? `[${selectedKill.killer.alliance}] `
                    : ""}
                  {selectedKill.killer.guild} · IP{" "}
                  {selectedKill.killer.ip ?? "—"}
                </p>
                <Gear6Strip gear={selectedKill.killer.gear} size={36} />
              </div>

              <div className="space-y-2 rounded-xl border border-crimson-500/30 bg-crimson-500/5 p-3.5">
                <p className="text-[11px] font-bold text-crimson-400">
                  VICTIM (사망)
                </p>
                <Link
                  href={`/characters/${region}/${encodeURIComponent(selectedKill.victim.name)}`}
                  className="block text-base font-extrabold text-slate-50 hover:text-amberforge-300"
                >
                  {selectedKill.victim.name}
                </Link>
                <p className="text-xs text-slate-400">
                  {selectedKill.victim.alliance
                    ? `[${selectedKill.victim.alliance}] `
                    : ""}
                  {selectedKill.victim.guild} · IP{" "}
                  {selectedKill.victim.ip ?? "—"}
                </p>
                <Gear6Strip gear={selectedKill.victim.gear} size={36} />
              </div>
            </div>

            {selectedKill.assists.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-300">
                  어시스트 참여자 ({selectedKill.assistCount}명)
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {selectedKill.assists.map((a) => (
                    <div
                      key={a.name}
                      className="flex items-center justify-between rounded-lg border border-obsidian-800 bg-obsidian-950/70 px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-semibold text-slate-200">
                        {a.name}{" "}
                        <span className="text-[10px] text-slate-500">
                          ({a.guild})
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-purple-300">
                        {a.damage > 0 ? `DMG ${fmtCompact(a.damage)}` : ""}
                        {a.heal > 0 ? ` HEAL ${fmtCompact(a.heal)}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
