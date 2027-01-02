"use client";

import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { Pause, Play } from "lucide-react";
import type {
  BattleAnalyticsResult,
  BattlePlayerRow,
  BattleRole,
} from "@/lib/albion/battle-analytics";
import {
  advance,
  busiestStart,
  coverageText,
  highlightMs,
  killBuckets,
  nextKillTime,
  prevKillTime,
  replayDuration,
  replayMarks,
  replayStateAt,
  rowNeighbour,
  type ReplayMark,
  type ReplaySide,
} from "@/lib/albion/battle-replay";

const ROLES: BattleRole[] = [
  "탱커",
  "힐러",
  "지원",
  "원딜",
  "근딜",
  "변신·기타",
];
const SPEEDS = [1, 4, 10];
const PAINT_MS = 100;
const KEY_STEP_MS = 5000;

const SIDE_TEXT: Record<ReplaySide, string> = {
  A: "text-sky-300",
  B: "text-crimson-400",
  C: "text-slate-300",
};
const SIDE_CELL: Record<ReplaySide, string> = {
  A: "bg-sky-400",
  B: "bg-crimson-400",
  C: "bg-slate-400",
};
const SIDE_FILL: Record<ReplaySide, string> = {
  A: "fill-sky-400",
  B: "fill-crimson-400",
  C: "fill-slate-500",
};

const MARK_RING: Record<ReplayMark, string> = {
  killer: "ring-2 ring-amberforge-400",
  victim: "ring-2 ring-white",
  assist: "ring-2 ring-slate-400",
};

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const PlayerCell = memo(function PlayerCell({
  index,
  player,
  down,
  mark,
  selected,
  tabStop,
}: {
  index: number;
  player: BattlePlayerRow;
  down: boolean;
  mark: ReplayMark | null;
  selected: boolean;
  tabStop: boolean;
}) {
  return (
    <button
      type="button"
      data-player={index}
      tabIndex={tabStop ? 0 : -1}
      aria-pressed={selected}
      aria-label={`${player.name}, ${player.role}${down ? ", 기록상 사망" : ""}`}
      title={player.name}
      className={`h-4 w-4 rounded-sm ${
        down ? "border border-obsidian-600 bg-transparent" : SIDE_CELL[player.side]
      } ${mark ? MARK_RING[mark] : ""} ${
        selected ? "outline outline-2 outline-offset-2 outline-jade-400" : ""
      }`}
    />
  );
});

function SidePanel({
  side,
  players,
  down,
  marks,
  selected,
  onSelect,
  className = "",
}: {
  side: ReplaySide;
  players: BattlePlayerRow[];
  down: Set<number>;
  marks: Map<number, ReplayMark>;
  selected: number | null;
  onSelect: (index: number) => void;
  className?: string;
}) {
  const groups = useMemo(
    () =>
      ROLES.map((role) => ({
        role,
        members: players.flatMap((p, i) =>
          p.side === side && p.role === role ? [i] : [],
        ),
      })).filter((g) => g.members.length > 0),
    [players, side],
  );
  const order = useMemo(() => groups.flatMap((g) => g.members), [groups]);
  // One Tab stop per side; arrow keys move between the cells.
  // Kept by player id: refetched records reorder `players`.
  const [stopId, setStopId] = useState<string | null>(null);
  const tabStop = order.find((i) => players[i].id === stopId) ?? order[0];
  if (order.length === 0) return null;

  function cellIndex(target: EventTarget): number | null {
    const cell = (target as HTMLElement).closest<HTMLElement>("[data-player]");
    return cell ? Number(cell.dataset.player) : null;
  }

  function handleClick(e: MouseEvent<HTMLDivElement>) {
    const index = cellIndex(e.target);
    if (index === null) return;
    setStopId(players[index].id);
    onSelect(index);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const index = cellIndex(e.target);
    if (index === null || e.altKey || e.ctrlKey || e.metaKey) return;
    const at = order.indexOf(index);
    // Same order as `order`: both follow the role groups.
    const cells = [
      ...e.currentTarget.querySelectorAll<HTMLElement>("[data-player]"),
    ];
    let to: number;
    if (e.key === "ArrowLeft") to = Math.max(0, at - 1);
    else if (e.key === "ArrowRight") to = Math.min(order.length - 1, at + 1);
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = order.length - 1;
    else if (e.key === "ArrowUp" || e.key === "ArrowDown")
      to = rowNeighbour(
        cells.map((c) => c.getBoundingClientRect()),
        at,
        e.key === "ArrowUp" ? -1 : 1,
      );
    else return;
    e.preventDefault();
    setStopId(players[order[to]].id);
    cells[to].focus();
  }

  const right = side === "B";
  return (
    <div
      role="group"
      aria-label={side === "C" ? "제3세력 참가자" : `추정 진영 ${side} 참가자`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`min-w-0 space-y-3 ${right ? "text-right" : ""} ${className}`}
    >
      {groups.map((g) => (
        <div key={g.role}>
          <p className="mb-1 text-[11px] text-slate-400 tabular-nums">
            {side === "C" ? "제3세력 · " : ""}
            {g.role} {g.members.length}
          </p>
          <div className={`flex flex-wrap gap-1 ${right ? "justify-end" : ""}`}>
            {g.members.map((i) => (
              <PlayerCell
                key={players[i].id}
                index={i}
                player={players[i]}
                down={down.has(i)}
                mark={marks.get(i) ?? null}
                selected={selected === i}
                tabStop={tabStop === i}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const KillHistogram = memo(function KillHistogram({
  buckets,
}: {
  buckets: Record<ReplaySide, number>[];
}) {
  const max = Math.max(1, ...buckets.map((b) => b.A + b.B + b.C));
  return (
    <svg
      viewBox={`0 0 ${buckets.length} ${max}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="h-14 w-full"
    >
      {buckets.flatMap((b, i) => {
        let top = max;
        return (["A", "B", "C"] as const).map((side) => {
          top -= b[side];
          return (
            <rect
              key={`${i}${side}`}
              x={i + 0.1}
              y={top}
              width={0.8}
              height={b[side]}
              className={SIDE_FILL[side]}
            />
          );
        });
      })}
    </svg>
  );
});

export function BattleReplay({
  analytics,
  totalKills,
}: {
  analytics: BattleAnalyticsResult;
  totalKills: number;
}) {
  const { players, replay } = analytics;
  const sides = useMemo(() => players.map((p) => p.side), [players]);
  const buckets = useMemo(() => killBuckets(replay, sides), [replay, sides]);
  const duration = replayDuration(replay);

  const [t, setT] = useState(0);
  const [speed, setSpeed] = useState(4);
  const [playing, setPlaying] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let last: number | null = null;
    let painted = 0;
    let frame = requestAnimationFrame(function tick(at) {
      now.current = advance(now.current, at - (last ?? at), speed, duration);
      last = at;
      if (now.current >= duration) {
        setT(duration);
        setPlaying(false);
        return;
      }
      if (at - painted >= PAINT_MS) {
        painted = at;
        setT(now.current);
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, duration]);

  const state = useMemo(
    () => replayStateAt(replay, sides, t),
    [replay, sides, t],
  );

  if (replay.length < 2) return null;

  function seek(to: number) {
    now.current = to;
    setT(to);
  }

  function togglePlay() {
    if (!playing && now.current >= duration) seek(0);
    else setT(now.current);
    setPlaying(!playing);
  }

  function step(to: number | null) {
    setPlaying(false);
    seek(to ?? now.current);
  }

  // Native arrows move one 100ms step, far too slow for a long battle.
  function handleSliderKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const forward = e.key === "ArrowRight" || e.key === "ArrowUp";
    if (!forward && e.key !== "ArrowLeft" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const to = now.current + (forward ? KEY_STEP_MS : -KEY_STEP_MS);
    seek(Math.min(duration, Math.max(0, to)));
  }

  const marks = replayMarks(replay, t, highlightMs(speed));

  const recent = replay
    .slice(Math.max(0, state.applied - 7), state.applied)
    .reverse();
  const missing = coverageText(analytics.totalEventsParsed, totalKills);
  const found = players.findIndex((p) => p.id === selectedId);
  const selected = found < 0 ? null : found;
  const person = selected === null ? null : players[selected];
  const past = replay.slice(0, state.applied);
  const groupsOf = (side: ReplaySide) =>
    analytics.sides.find((s) => s.side === side)?.topGroups.join(", ") ?? "—";
  const panel = { players, marks, selected, down: state.down };
  const toggleSelected = (i: number) =>
    setSelectedId((prev) => (prev === players[i].id ? null : players[i].id));
  const button =
    "min-h-10 rounded-lg border px-3 text-xs font-semibold tabular-nums";
  const idle =
    "border-obsidian-700 bg-obsidian-900 text-slate-200 hover:border-amberforge-400";
  const active = "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300";

  return (
    <section
      aria-label="전투 리플레이"
      className="flex flex-col rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
          <Play className="h-4 w-4 text-amberforge-400" aria-hidden="true" />
          전투 리플레이
        </h3>
        {missing && (
          <p className="text-xs font-semibold text-amberforge-300">{missing}</p>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 tabular-nums">
        {(["A", "B"] as const).map((side) => (
          <div
            key={side}
            className={side === "B" ? "order-3 text-right" : "order-1"}
          >
            <p className="truncate text-xs text-slate-300">
              진영 {side} · 추정 · {groupsOf(side)}
            </p>
            <p className={`text-3xl font-extrabold ${SIDE_TEXT[side]}`}>
              {state.kills[side]}
            </p>
            <p className="text-xs text-slate-400">사망 {state.deaths[side]}</p>
          </div>
        ))}
        <p className="order-2 text-base font-bold text-slate-100">
          {clock(t)} / {clock(duration)}
        </p>
      </div>

      {/* Under the score on phones, below the cells on wide screens */}
      <div className="mt-3 lg:order-1 lg:mt-2">
        <div className="relative">
          <KillHistogram buckets={buckets} />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-0.5 bg-slate-50"
            style={{ left: `${(t / duration) * 100}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={duration}
          step={100}
          value={t}
          onChange={(e) => seek(Number(e.target.value))}
          onKeyDown={handleSliderKey}
          aria-label="재생 위치"
          aria-valuetext={clock(t)}
          className="mt-1 w-full accent-amberforge-400"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className={`${button} inline-flex items-center gap-1.5 border-amberforge-400 bg-amberforge-500 text-obsidian-950`}
          >
            {playing ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            {playing ? "멈춤" : "재생"}
          </button>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={speed === s}
              onClick={() => setSpeed(s)}
              className={`${button} ${speed === s ? active : idle}`}
            >
              {s}x
            </button>
          ))}
          <button
            type="button"
            onClick={() => step(prevKillTime(replay, now.current))}
            className={`${button} ${idle}`}
          >
            이전 킬
          </button>
          <button
            type="button"
            onClick={() => step(nextKillTime(replay, now.current))}
            className={`${button} ${idle}`}
          >
            다음 킬
          </button>
          <button
            type="button"
            onClick={() => {
              seek(busiestStart(replay));
              setPlaying(true);
            }}
            className={`${button} ${idle}`}
          >
            최대 격전
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem_minmax(0,1fr)]">
        <SidePanel
          side="A"
          {...panel}
          onSelect={toggleSelected}
          className="order-2 lg:order-1"
        />
        <div className="order-1 col-span-2 lg:order-2 lg:col-span-1 lg:border-x lg:border-obsidian-800 lg:px-3">
          <p className="mb-1 text-[11px] text-slate-400">처치 기록</p>
          <ol className="min-h-36 lg:min-h-[21rem]">
            {recent.map((e, i) => (
              <li
                key={state.applied - i}
                className={`h-12 border-b border-obsidian-800 py-1.5 text-xs ${
                  i >= 3 ? "hidden lg:block" : ""
                }`}
              >
                <p className="truncate">
                  <span className="text-slate-400 tabular-nums">
                    {clock(e.t)}{" "}
                  </span>
                  <strong className={SIDE_TEXT[sides[e.k]]}>
                    {players[e.k].name}
                  </strong>{" "}
                  →{" "}
                  <strong className={SIDE_TEXT[sides[e.v]]}>
                    {players[e.v].name}
                  </strong>
                </p>
                <p className="truncate text-[11px] text-slate-400 tabular-nums">
                  {players[e.k].weaponName} · 기록된 어시스트 {e.assists.length}{" "}
                  · 명성 {e.fame.toLocaleString("ko-KR")}
                </p>
              </li>
            ))}
          </ol>
        </div>
        <SidePanel
          side="B"
          {...panel}
          onSelect={toggleSelected}
          className="order-3"
        />
        <SidePanel
          side="C"
          {...panel}
          onSelect={toggleSelected}
          className="order-4 col-span-2 lg:col-span-3"
        />
      </div>

      <div className="mt-4 flex min-h-5 flex-wrap gap-x-2 text-xs text-slate-300">
        <p aria-live="polite">
          {person
            ? `${person.name} · ${person.guild} · ${person.weaponName}`
            : "칸 하나가 한 명입니다. 누르면 정보가 나옵니다."}
        </p>
        {person && (
          <p className="tabular-nums">
            이 시점까지 {past.filter((e) => e.k === selected).length}킬{" "}
            {past.filter((e) => e.v === selected).length}데스
          </p>
        )}
      </div>

      <p className="mt-3 text-[11px] text-slate-400 lg:order-2">
        공개 처치 기록으로 재구성했습니다. 진영은 추정이며, 기록에 없는 위치와
        부활 시점은 표시하지 않습니다.
      </p>
    </section>
  );
}
