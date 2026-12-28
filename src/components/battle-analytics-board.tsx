"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Flame,
  Heart,
  Search,
  Shield,
  Skull,
  Swords,
  Users,
} from "lucide-react";
import type {
  BattleAnalyticsResult,
  BattleGroupRow,
  BattleMvpCard,
  BattlePlayerRow,
  BattleRole,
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
    <div className={`rounded-xl border bg-obsidian-950/80 p-3.5 ${borderClass}`}>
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
            <p className={`mt-0.5 text-base font-extrabold tabular-nums ${accentClass}`}>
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

type GroupSortKey = "players" | "kills" | "deaths" | "avgIp" | "fame";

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
          placeholder="검색..."
          className="w-36 rounded-md border border-obsidian-700 bg-obsidian-900 px-2.5 py-1 text-xs text-slate-100"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-obsidian-800 text-[11px] text-slate-400">
              <th className="py-2 pr-2">이름</th>
              {showAlliance && <th className="py-2 pr-2">연합</th>}
              {th("players", "인원")}
              {th("kills", "킬")}
              {th("deaths", "데스")}
              {th("avgIp", "평균 IP")}
              {th("fame", "명성")}
            </tr>
          </thead>
          <tbody className="divide-y divide-obsidian-800/70 tabular-nums">
            {slice.map((r) => (
              <tr key={r.name} className="hover:bg-obsidian-900/60">
                <td className="max-w-[140px] truncate py-2 pr-2 font-semibold text-slate-100">
                  {r.name}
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

type PlayerSortKey = "kills" | "deaths" | "damage" | "heal" | "ip" | "killFame";

export function BattleAnalyticsBoard({
  region,
  analytics,
}: {
  region: AlbionRegion;
  analytics: BattleAnalyticsResult;
}) {
  // Composition selector
  const [compGroup, setCompGroup] = useState("all");
  const [compRole, setCompRole] = useState<BattleRole>("탱커");

  // Player leaderboard controls
  const [playerQuery, setPlayerQuery] = useState("");
  const [guildFilter, setGuildFilter] = useState("all");
  const [allianceFilter, setAllianceFilter] = useState("all");
  const [playerSort, setPlayerSort] = useState<PlayerSortKey>("kills");
  const [playerPage, setPlayerPage] = useState(0);
  const [copiedRoster, setCopiedRoster] = useState(false);

  const compPlayers = useMemo(() => {
    if (compGroup === "all") return analytics.players;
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
        if (
          allianceFilter !== "all" &&
          (p.alliance || "무연합") !== allianceFilter
        )
          return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.guild.toLowerCase().includes(q) ||
          p.weaponName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b[playerSort] ?? 0) - (a[playerSort] ?? 0));
  }, [analytics.players, playerQuery, guildFilter, allianceFilter, playerSort]);

  const pPageSize = 15;
  const pTotalPages = Math.max(1, Math.ceil(filteredPlayers.length / pPageSize));
  const pSlice: BattlePlayerRow[] = filteredPlayers.slice(
    playerPage * pPageSize,
    (playerPage + 1) * pPageSize,
  );

  async function handleCopyPlayers() {
    const text = filteredPlayers
      .map(
        (p) =>
          `${p.name}\t${p.guild}\t${p.weaponName}\tIP:${p.ip ?? "-"}\tK:${p.kills}/D:${p.deaths}`,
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
    <div className="space-y-6">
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
      <div className="grid gap-4 lg:grid-cols-2">
        <GroupBreakdownTable title="연합별 성적" rows={analytics.alliances} />
        <GroupBreakdownTable
          title="길드별 성적"
          rows={analytics.guilds}
          showAlliance
        />
      </div>

      {/* Role & Weapon Composition Summary */}
      <section className="rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Users className="h-4 w-4 text-amberforge-400" />
              역할별 무기 조합 (Players Composition)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              길드나 연합을 선택해 탱커·힐러·지원·딜러 비중과 무기 구성을
              확인하세요.
            </p>
          </div>
          <select
            aria-label="조합 분석 대상"
            value={compGroup}
            onChange={(e) => setCompGroup(e.target.value)}
            className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-1.5 text-xs text-slate-100"
          >
            <option value="all">전체 참가자 ({analytics.players.length}명)</option>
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
          {/* Role Distribution Bars */}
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

          {/* Selected Role Weapons Grid */}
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

      {/* Player Leaderboard */}
      <section className="rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="text-sm font-extrabold text-slate-100">
            플레이어 랭킹 보드 ({filteredPlayers.length}명)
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
                placeholder="플레이어·무기 검색"
                className="w-40 rounded-lg border border-obsidian-700 bg-obsidian-900 py-1.5 pl-8 pr-2.5 text-xs text-slate-100"
              />
            </div>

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

            <select
              aria-label="연합 필터"
              value={allianceFilter}
              onChange={(e) => {
                setAllianceFilter(e.target.value);
                setPlayerPage(0);
              }}
              className="max-w-[130px] rounded-lg border border-obsidian-700 bg-obsidian-900 px-2.5 py-1.5 text-xs text-slate-100"
            >
              <option value="all">전체 연합</option>
              {analytics.alliances.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name} ({a.players})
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
                <th className="py-2.5 pr-3">플레이어 / 무기</th>
                <th className="py-2.5 pr-3">길드</th>
                <th className="py-2.5 pr-3">연합</th>
                {pTh("ip", "IP")}
                {pTh("damage", "DMG")}
                {pTh("heal", "HEAL")}
                {pTh("kills", "킬")}
                {pTh("deaths", "데스")}
                {pTh("killFame", "킬 명성")}
              </tr>
            </thead>
            <tbody className="divide-y divide-obsidian-800/70 tabular-nums">
              {pSlice.map((p) => (
                <tr key={p.id} className="hover:bg-obsidian-900/60">
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <div className="grid size-8 shrink-0 place-items-center overflow-hidden rounded border border-obsidian-700 bg-obsidian-900">
                        {p.weaponIcon ? (
                          <Image
                            unoptimized
                            src={`https://render.albiononline.com/v1/item/${p.weaponIcon}.png?size=64`}
                            alt={p.weaponName}
                            width={32}
                            height={32}
                          />
                        ) : (
                          <Shield className="h-3.5 w-3.5 text-slate-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/characters/${region}/${encodeURIComponent(p.name)}`}
                          className="block truncate font-bold text-slate-100 hover:text-amberforge-300"
                        >
                          {p.name}
                        </Link>
                        <p className="truncate text-[10px] text-slate-400">
                          {p.weaponName}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="max-w-[130px] truncate py-2 pr-3 text-slate-300">
                    {p.guild}
                  </td>
                  <td className="py-2 pr-3 text-slate-400">
                    {p.alliance || "—"}
                  </td>
                  <td className="py-2 pr-3 text-right text-slate-200">
                    {p.ip ?? "—"}
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold text-purple-300">
                    {p.damage > 0 ? fmtCompact(p.damage) : "—"}
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold text-jade-400">
                    {p.heal > 0 ? fmtCompact(p.heal) : "—"}
                  </td>
                  <td className="py-2 pr-3 text-right font-bold text-crimson-400">
                    {p.kills}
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
    </div>
  );
}
