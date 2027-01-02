"use client";

import { usePageReturn } from "./use-page-return";

import Link from "next/link";
import game from "@/lib/albion/game-mobs.json";
import { useMemo, useRef, useState } from "react";
import {
  Coins,
  Flame,
  Heart,
  Search,
  Shield,
  Skull,
  Swords,
  X,
} from "lucide-react";
import {
  MOBS_DB,
  TIER_MULT,
  type MobFaction,
  type MobRecord,
  type MobType,
} from "@/lib/albion/mobs-data";

const FACTIONS: Array<MobFaction | "all"> = [
  "all",
  "언데드",
  "모르가나",
  "키퍼",
  "이단자",
  "아발론인",
  "악마",
  "생물·안개",
];

const MOB_TYPES: Array<MobType | "all"> = [
  "all",
  "보스",
  "미니보스",
  "챔피언",
  "일반 몹",
  "약한 몹",
  "생물",
];

const ALL_CONTENTS = [...new Set(MOBS_DB.flatMap(m => m.contents))];

function displayTier(m: MobRecord, tier: number | "all") {
  return tier === "all" ? (m.tiers.includes(6) ? 6 : Math.max(...m.tiers)) : tier;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

function typeBadgeClass(t: MobType): string {
  if (t === "보스")
    return "bg-crimson-500/20 text-crimson-300 border-crimson-500/40";
  if (t === "미니보스")
    return "bg-amberforge-500/20 text-amberforge-300 border-amberforge-500/40";
  if (t === "챔피언")
    return "bg-purple-500/20 text-purple-300 border-purple-500/40";
  if (t === "생물") return "bg-jade-500/20 text-jade-300 border-jade-500/40";
  return "bg-obsidian-800 text-slate-300 border-obsidian-700";
}

const codes: Record<string, string> = {
  "avalon-sir-bedivere": "T6_MOB_RD_AVALON_WOUNDED_KING_ELITE_BOSS",
  "avalon-gold-chest-boss": "T6_MOB_RD_AVALON_CONSTRUCT_ELITE_BOSS",
  "mists-fey-dragon": "T8_MOB_MISTS_FAIRYDRAGON",
  "hide-direwolf": "MOB_DIREWOLF",
};
const sourceRows = new Map(game.rows.map(row => [row.code, row]));

function values(m: MobRecord, tier: number) {
  const original = sourceRows.get(codes[m.id]);
  if (original?.tier === tier) return { hp: original.hp, fame: original.fame, verified: true };
  return { hp: Math.round(m.baseT6Hp * TIER_MULT[tier].hp),
    fame: Math.round(m.baseT6Fame * TIER_MULT[tier].fame), verified: false };
}

function GameRecords({initial}:{initial:string}) {
  const [search, setSearch] = useState(initial);
  const [tier, setTier] = useState(0);
  const [limit, setLimit] = useState(24);
  usePageReturn("agg:gameSearch", { search, tier, limit }, saved => {
    setSearch(saved.search);
    setTier(saved.tier);
    setLimit(saved.limit);
  });
  const q = search.trim().toLowerCase().replaceAll(" ", "");
  const matches = game.rows.filter(row => (!tier || row.tier === tier) &&
    [row.ko, row.en, row.code].some(s => s.toLowerCase().replaceAll(" ", "").includes(q)))
    .sort((a,b) => Number(b.code.toLowerCase() === q) - Number(a.code.toLowerCase() === q));
  return <section className="space-y-3">
    <div className="panel-surface space-y-3 p-4 text-sm">
      <div className="flex gap-2">
        <input type="search" aria-label="게임 몬스터 검색" className="min-w-0 grow rounded bg-obsidian-950 p-2"
          placeholder="한국어·영문 이름 또는 코드" value={search} onChange={e => {setSearch(e.target.value); setLimit(24);}}/>
        <select aria-label="게임 데이터 티어" className="rounded bg-obsidian-950 p-2" value={tier}
          onChange={e => {setTier(Number(e.target.value)); setLimit(24);}}>
          <option value={0}>모든 티어</option>
          {[1,2,3,4,5,6,7,8].map(t => <option key={t} value={t}>T{t}</option>)}
        </select>
      </div>
      <p role="status">{matches.length} / {game.rows.length}개 항목 · 같은 이름의 변형을 포함합니다.</p>
      <p className="text-xs text-slate-400">원본에 한국어 이름·체력·명성이 있는 적대 몬스터입니다. 지역·난이도·이벤트 보정 전 값으로 실제 보상과 다를 수 있습니다.{" "}
        <a href={`https://github.com/ao-data/ao-bin-dumps/blob/${game.revision}/mobs.xml`} target="_blank" rel="noopener noreferrer" className="text-amberforge-300">게임 데이터 출처</a>
      </p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {matches.slice(0,limit).map(m => <article className="panel-surface min-w-0 space-y-2 p-4 text-sm" key={m.code}>
        <h3 className="font-bold"><span className="mr-2 text-amberforge-300">T{m.tier}</span>{m.ko}</h3>
        <p className="text-xs text-slate-400">{m.en}</p>
        <p className="flex flex-wrap gap-x-4 tabular-nums"><span>체력 {fmt(m.hp)}</span><span className="text-jade-300">기본 명성 {fmt(m.fame)}</span></p>
        <code className="block break-all text-[11px] text-slate-400">{m.code}</code>
      </article>)}
    </div>
    {limit < matches.length && <button className="btn-forge min-h-11 w-full" onClick={() => setLimit(limit+24)}>더 보기 ({matches.length-limit}개 남음)</button>}
  </section>;
}

export function MobsExplorer({initial=""}:{initial?:string}) {
  const [gameView, setGameView] = useState(!!initial);
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [faction, setFaction] = useState<MobFaction | "all">("all");
  const [type, setType] = useState<MobType | "all">("all");
  const [content, setContent] = useState("all");
  const [tier, setTier] = useState<number | "all">("all");
  const [sortBy, setSortBy] = useState<"fame" | "hp" | "name">("fame");

  usePageReturn("agg:bestiary", { gameView, query, faction, type, content, tier, sortBy }, saved => {
    setGameView(saved.gameView);
    setQuery(saved.query);
    setFaction(saved.faction);
    setType(saved.type);
    setContent(saved.content);
    setTier(saved.tier);
    setSortBy(saved.sortBy);
  });
  const [selectedMob, setSelectedMob] = useState<MobRecord | null>(null);
  const [modalTier, setModalTier] = useState(6);
  const [blackZoneBonus, setBlackZoneBonus] = useState(true);
  const [premiumBonus, setPremiumBonus] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    function value(m: MobRecord) {
      const stats = values(m, displayTier(m, tier));
      return sortBy === "hp" ? stats.hp : stats.fame;
    }
    return MOBS_DB.filter((m) => {
      if (faction !== "all" && m.faction !== faction) return false;
      if (type !== "all" && m.type !== type) return false;
      if (content !== "all" && !m.contents.includes(content)) return false;
      if (tier !== "all" && !m.tiers.includes(tier)) return false;
      if (
        q &&
        !m.nameKo.toLowerCase().includes(q) &&
        !m.nameEn.toLowerCase().includes(q) &&
        !m.contents.some((c) => c.toLowerCase().includes(q))
      )
        return false;
      return true;
    }).sort((a, b) => {
      if (sortBy === "name") return a.nameKo.localeCompare(b.nameKo, "ko");
      return value(b) - value(a);
    });
  }, [query, faction, type, content, tier, sortBy]);

  function openMob(m: MobRecord) {
    setSelectedMob(m);
    setModalTier(displayTier(m, tier));
    dialog.current?.showModal();
  }

  const modalStats = useMemo(() => {
    if (!selectedMob) return null;
    const mult = TIER_MULT[modalTier] ?? TIER_MULT[6];
    const { hp, fame: baseFame, verified } = values(selectedMob, modalTier);
    const dmg = Math.round(selectedMob.baseT6Damage * mult.dmg);
    const fameMult = (blackZoneBonus ? 1.65 : 1.0) * (premiumBonus ? 1.5 : 1.0);
    const boostedFame = Math.round(baseFame * fameMult);
    return { hp, dmg, verified, baseFame, boostedFame, ip: mult.ip };
  }, [selectedMob, modalTier, blackZoneBonus, premiumBonus]);

  return (
    <div className="atlas space-y-4">
      <section className="frontier build-banner">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1>몬스터 도감</h1>
          <div className="flex gap-3 text-xs font-bold text-amberforge-300">
            <Link href="/world">월드맵 ↗</Link>
            <Link href="/events">이벤트 ↗</Link>
          </div>
        </div>
        <p className="text-sm text-slate-200">
          공략 {MOBS_DB.length}종 · 게임 데이터 {game.rows.length}개 항목. 공략에서 원본 표시가 없는 수치는 추정치입니다.
        </p>
      </section>

      <div className="flex gap-2 text-sm">
        <button aria-pressed={!gameView} className="min-h-10 flex-1 rounded-lg bg-obsidian-900 aria-pressed:text-amberforge-300 aria-pressed:ring-1" onClick={() => setGameView(false)}>이미지·공략</button>
        <button aria-pressed={gameView} className="min-h-10 flex-1 rounded-lg bg-obsidian-900 aria-pressed:text-amberforge-300 aria-pressed:ring-1" onClick={() => setGameView(true)}>게임 데이터</button>
      </div>
      {gameView ? <GameRecords initial={initial}/> : <>
      {/* Faction Pills + Filter Controls */}
      <section className="panel-surface space-y-3 p-3 sm:p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="몬스터 검색"
            placeholder="한글·영문 이름 또는 콘텐츠 검색"
            className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-2 pl-8 pr-3 text-slate-100"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FACTIONS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={faction === f}
              onClick={() => setFaction(f)}
              className={`rounded-lg border px-2.5 min-h-9 text-xs font-bold transition ${
                faction === f
                  ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                  : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
              }`}
            >
              {f === "all" ? `전체 (${MOBS_DB.length})` : f}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {" "}
          <select
            aria-label="유형 필터"
            value={type}
            onChange={(e) => setType(e.target.value as MobType | "all")}
            className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
          >
            {MOB_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "all" ? "모든 유형" : t}
              </option>
            ))}
          </select>
          <select
            aria-label="콘텐츠 필터"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
          >
            <option value="all">모든 콘텐츠</option>
            {ALL_CONTENTS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="티어 필터"
            value={tier}
            onChange={(e) =>
              setTier(e.target.value === "all" ? "all" : Number(e.target.value))
            }
            className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
          >
            <option value="all">모든 티어</option>
            {[3, 4, 5, 6, 7, 8].map((t) => (
              <option key={t} value={t}>
                T{t}
              </option>
            ))}
          </select>
          <select
            aria-label="정렬"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "fame" | "hp" | "name")
            }
            className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
          >
            <option value="fame">명성 높은 순</option>
            <option value="hp">체력 높은 순</option>
            <option value="name">이름순</option>
          </select>
        </div>
        <div className="flex items-center justify-between text-sm">
          <strong role="status" className="text-amberforge-300">
            검색 결과 {filtered.length}종
          </strong>
          <button
            className="min-h-9 text-xs text-slate-300"
            onClick={() => {
              setQuery("");
              setFaction("all");
              setType("all");
              setContent("all");
              setTier("all");
            }}
          >
            필터 초기화
          </button>
        </div>
      </section>

      {/* Mob Cards Grid */}
      {filtered.length === 0 ? (
        <div className="panel-surface p-10 text-center text-sm text-slate-400">
          조건에 해당하는 몬스터가 없습니다.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => {
            const shownTier = displayTier(m, tier);
            const stats = values(m, shownTier);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => openMob(m)}
                className="panel-surface flex flex-col justify-between gap-3 p-4 text-left transition hover:border-amberforge-400/60"
              >
                <div className="space-y-2">
                  <div className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/game-assets/mobs/${m.id}.webp`}
                      alt={m.nameKo}
                      loading="lazy"
                      className="size-14 shrink-0 rounded-xl border border-obsidian-700 bg-obsidian-950 object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-bold ${typeBadgeClass(m.type)}`}
                        >
                          {m.type}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">
                          {m.faction}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-50">
                        {m.nameKo}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {m.contents.join(" · ")}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 text-[10px]">
                    {m.tiers.map((t) => (
                      <span
                        key={t}
                        className={`rounded border px-1.5 py-0.5 font-mono font-bold ${t === shownTier ? "border-amberforge-400 text-amberforge-300" : "border-obsidian-700 bg-obsidian-950 text-slate-300"}`}
                      >
                        T{t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 items-center justify-between border-t border-obsidian-800 pt-2.5 text-xs tabular-nums">
                  <span className="text-slate-400">
                    {stats.verified && "원본 · "}T{shownTier} 체력{" "}
                    <strong className="text-slate-200">
                      {fmt(stats.hp)}
                    </strong>
                  </span>
                  <span className="font-extrabold text-amberforge-300">
                    기본 {fmt(stats.fame)} 명성
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      </>}
      {/* Mob Detail Modal */}
      <dialog
        ref={dialog}
        aria-labelledby="mob-title"
        className="m-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-xl bg-obsidian-950 text-slate-100 backdrop:bg-black/80"
        onClose={() => setSelectedMob(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {selectedMob && modalStats && (
          <div className="panel-surface max-h-[90dvh] space-y-4 overflow-y-auto overscroll-contain px-3 pb-4 sm:px-5">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-2 border-b border-obsidian-800 bg-obsidian-950 py-3">
              <div className="flex items-center gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/game-assets/mobs/${selectedMob.id}.webp`}
                  alt={selectedMob.nameKo}
                  className="size-12 sm:size-16 shrink-0 rounded-xl border border-obsidian-700 bg-obsidian-950 object-cover"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-xs font-bold ${typeBadgeClass(selectedMob.type)}`}
                    >
                      {selectedMob.type}
                    </span>
                    <span className="text-xs text-slate-400">
                      {selectedMob.faction} · {selectedMob.contents.join(", ")}
                    </span>
                  </div>
                  <h2
                    id="mob-title"
                    className="mt-1.5 text-xl font-extrabold text-slate-50"
                  >
                    {selectedMob.nameKo}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                aria-label="닫기"
                onClick={() => dialog.current?.close()}
                className="rounded-lg border border-obsidian-700 p-3 text-slate-400 hover:text-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            {/* Tier Selector + Fame Modifiers */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-obsidian-800 bg-obsidian-950 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">티어:</span>
                {selectedMob.tiers.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={modalTier === t}
                    onClick={() => setModalTier(t)}
                    className={`rounded-md border px-2.5 min-h-9 font-bold ${
                      modalTier === t
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-900 text-slate-300"
                    }`}
                  >
                    T{t}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-200">
                  <input
                    type="checkbox"
                    checked={blackZoneBonus}
                    onChange={(e) => setBlackZoneBonus(e.target.checked)}
                    className="accent-amberforge-500"
                  />
                  블랙존 가정 (+65%)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-200">
                  <input
                    type="checkbox"
                    checked={premiumBonus}
                    onChange={(e) => setPremiumBonus(e.target.checked)}
                    className="accent-amberforge-500"
                  />
                  프리미엄 (+50%)
                </label>
              </div>
            </div>

            <p className="text-xs text-slate-400">{modalStats.verified ? "체력·기본 명성은 게임 원본입니다. 그 외 수치는 추정치입니다." : "체력과 명성은 T6 기준값에 티어 배율을 적용한 추정치입니다."}</p>
            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs tabular-nums">
              <div className="rounded-xl border border-obsidian-800 bg-obsidian-950 p-3">
                <p className="flex items-center gap-1 text-slate-400">
                  <Heart size={12} className="text-crimson-400" />
                  체력 (HP)
                </p>
                <p className="mt-1 text-base font-extrabold text-slate-50">
                  {fmt(modalStats.hp)}
                </p>
              </div>
              <div className="rounded-xl border border-obsidian-800 bg-obsidian-950 p-3">
                <p className="flex items-center gap-1 text-slate-400">
                  <Swords size={12} className="text-amberforge-400" />
                  공격력 ({selectedMob.attackType})
                </p>
                <p className="mt-1 text-base font-extrabold text-slate-50">
                  {fmt(modalStats.dmg)}
                </p>
              </div>
              <div className="rounded-xl border border-obsidian-800 bg-obsidian-950 p-3">
                <p className="flex items-center gap-1 text-slate-400">
                  <Shield size={12} className="text-sky-400" />
                  방어 / 마저
                </p>
                <p className="mt-1 text-base font-extrabold text-slate-50">
                  {selectedMob.armor} / {selectedMob.magicResist}
                </p>
              </div>
              <div className="rounded-xl border border-amberforge-500/35 bg-amberforge-500/10 p-3">
                <p className="flex items-center gap-1 text-amberforge-300">
                  <Flame size={12} />
                  예상 명성 (배율 곱 적용)
                </p>
                <p className="mt-1 text-base font-extrabold text-amberforge-200">
                  {fmt(modalStats.boostedFame)}
                </p>
                <p className="text-[10px] text-slate-400">
                  기본 {fmt(modalStats.baseFame)}
                </p>
              </div>
            </div>

            {/* Loot Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-100">
                  <Skull size={15} className="text-amberforge-400" />
                  전리품 예시
                </h3>
                {selectedMob.silverDrop && (
                  <span className="inline-flex items-center gap-1 rounded bg-amberforge-500/15 px-2 py-0.5 text-[11px] font-bold text-amberforge-300">
                    <Coins size={11} />
                    실버 드롭
                  </span>
                )}
              </div>
              <div className="divide-y divide-obsidian-800 rounded-xl border border-obsidian-800 bg-obsidian-950 px-3 text-xs">
                <p className="py-2 text-slate-400">드롭률과 재생성 시간은 참고용 추정치입니다. 실제 보상은 지역과 패치에 따라 달라집니다.</p>
              {selectedMob.loot.map((l) => (
                  <div
                    key={l.item}
                    className="flex items-center justify-between py-2.5"
                  >
                    <span className="font-semibold text-slate-200">
                      {l.item}
                    </span>
                    <span className="font-mono font-bold text-jade-400">
                      {l.rate}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Strategy Tip */}
            <div className="rounded-xl border border-jade-500/30 bg-jade-500/10 p-3.5 text-xs text-slate-200">
              <strong className="text-jade-300">공략 팁:</strong>{" "}
              {selectedMob.tip} (재생성: {selectedMob.respawn} · 기준 IP 약{" "}
              {modalStats.ip})
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
