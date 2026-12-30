"use client";

import { Planner } from "./planner";
import { usePageReturn } from "./use-page-return";

import { servers, sourceUrl, type ServerKey } from "@/lib/albion/bonus-servers";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Calendar, Clock, Flame, Hammer, Pickaxe, Search } from "lucide-react";

const TIMEZONE_OPTIONS = [
  { id: "Asia/Seoul", label: "한국 (KST · UTC+9)" },
  { id: "Asia/Tokyo", label: "일본 (JST · UTC+9)" },
  { id: "UTC", label: "협정 세계시 (UTC+0)" },
  { id: "America/New_York", label: "미국 동부 (EST/EDT)" },
  { id: "America/Los_Angeles", label: "미국 서부 (PST/PDT)" },
  { id: "Europe/Berlin", label: "유럽 중부 (CET/CEST)" },
  { id: "Europe/London", label: "영국 (GMT/BST)" },
  { id: "Asia/Singapore", label: "싱가포르/대만 (SGT · UTC+8)" },
];

const ACTIVITY_EVENTS = [
  {
    name: "심연의 부름 (Call of the Depths)",
    bonus: "심연에서 명성과 전리품 증가",
    weight: "활동",
    duration: "회차별 상이",
    cooldown: "비정기",
  },
  {
    name: "안개와 연기 너머 (Through Mist and Smoke)",
    bonus: "심연 등 지정 콘텐츠 명성·전리품 보너스",
    weight: "활동",
    duration: "회차별 상이",
    cooldown: "비정기",
  },
  {
    name: "드래곤 지역·던전 출시 이벤트",
    bonus: "신규 지역과 던전 공개 기념 이벤트",
    weight: "특별 이벤트",
    duration: "회차별 상이",
    cooldown: "비정기",
  },
  {
    name: "명성 러시 (Fame Rush)",
    weight: "특별 이벤트",
    bonus: "모든 활동 명성 +25%",
    duration: "7일",
    cooldown: "비정기",
  },
  {
    name: "오픈월드 몹 명성 보너스",
    weight: "9.1%",
    bonus: "오픈월드 몹 처치 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "안개의 부름 (Call of the Mists)",
    weight: "9.1%",
    bonus: "안개(Mists) 몹 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "아발론의 길 보너스",
    weight: "9.1%",
    bonus: "아발론의 길 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "솔로 던전 보너스",
    weight: "9.1%",
    bonus: "솔로 무작위 던전 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "그룹 던전 보너스",
    weight: "9.1%",
    bonus: "그룹 무작위 던전 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "고정 던전 보너스",
    weight: "9.1%",
    bonus: "고정 던전(스태틱) 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "오염된 던전 (Corrupted)",
    weight: "9.1%",
    bonus: "오염된 던전 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "헬게이트 (Hellgates)",
    weight: "9.1%",
    bonus: "2v2 / 5v5 / 10v10 헬게이트 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "세력 전쟁 (Faction Warfare)",
    weight: "9.1%",
    bonus: "세력 포인트 획득량 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "수정 아레나 (Crystal Arena)",
    weight: "9.1%",
    bonus: "수정 아레나 보상·명성 보너스",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "아발론 레이드 (엘리트 던전)",
    weight: "9.1%",
    bonus: "아발론 엘리트 던전 명성 +25%",
    duration: "2~3일",
    cooldown: "9일",
  },
  {
    name: "도적 습격 강화",
    weight: "특별 이벤트",
    bonus: "레드존 도적 습격 세력 포인트 보너스",
    duration: "2일",
    cooldown: "비정기",
  },
  {
    name: "보물 상자 러시",
    weight: "특별 이벤트",
    bonus: "오픈월드 보물 상자 스폰 빈도 증가",
    duration: "3일",
    cooldown: "비정기",
  },
];

const GATHERING_EVENTS = [
  {
    name: "광석 채집 보너스",
    resource: "광석 (Ore)",
    chance: "14.3%",
    bonus: "광석 채집 수확량 +20%",
    duration: "2~3일",
    cooldown: "19일",
  },
  {
    name: "목재 채집 보너스",
    resource: "목재 (Wood)",
    chance: "14.3%",
    bonus: "목재 채집 수확량 +20%",
    duration: "2~3일",
    cooldown: "19일",
  },
  {
    name: "섬유 채집 보너스",
    resource: "섬유 (Fiber)",
    chance: "14.3%",
    bonus: "섬유 채집 수확량 +20%",
    duration: "2~3일",
    cooldown: "19일",
  },
  {
    name: "가죽 채집 보너스",
    resource: "가죽 (Hide)",
    chance: "14.3%",
    bonus: "가죽 채집 수확량 +20%",
    duration: "2~3일",
    cooldown: "19일",
  },
  {
    name: "석재 채집 보너스",
    resource: "석재 (Stone)",
    chance: "14.3%",
    bonus: "석재 채집 수확량 +20%",
    duration: "2~3일",
    cooldown: "19일",
  },
  {
    name: "낚시 보너스",
    resource: "낚시 (Fishing)",
    chance: "14.3%",
    bonus: "낚시 수확량 +20%",
    duration: "2~3일",
    cooldown: "19일",
  },
  {
    name: "추적 사냥 (Tracking)",
    resource: "추적 (Tracking)",
    chance: "14.3%",
    bonus: "추적 사냥 명성·전리품 보너스",
    duration: "2~3일",
    cooldown: "19일",
  },
];

const DAILY_CRAFT_CATEGORIES = [
  "광석 제련",
  "목재 제련",
  "섬유 제련",
  "가죽 제련",
  "석재 제련",
  "도끼",
  "검",
  "단검",
  "창",
  "활",
  "석궁",
  "메이스",
  "해머",
  "쿼터스태프",
  "전투 장갑",
  "화염 지팡이",
  "냉기 지팡이",
  "저주 지팡이",
  "비전 지팡이",
  "신성 지팡이",
  "자연 지팡이",
  "변신 지팡이",
  "판금 투구",
  "판금 갑옷",
  "판금 신발",
  "가죽 후드",
  "가죽 재킷",
  "가죽 신발",
  "천 두건",
  "천 로브",
  "천 샌들",
  "보조무기 (방패·횃불·고서)",
  "가방",
  "망토",
  "채집 도구",
  "채집 장비",
  "요리 (음식)",
  "연금술 (물약)",
];

const SEASONAL_EVENTS = [
  {
    name: "크리스마스 (엉클 프로스트의 귀환)",
    period: "매년 12월",
    icon: "/game-assets/events/christmas.webp",
    reward: "크리스마스 전용 던전 · 눈덩이 · 한정 외형 · 우편 보상",
  },
  {
    name: "할로윈 (할로우폴의 공포)",
    period: "매년 10월~11월",
    icon: "/game-assets/events/halloween.webp",
    reward: "할로윈 전용 솔로/그룹 던전 · 한정 탈것 스킨",
  },
  {
    name: "알비온 온라인 기념일",
    period: "매년 7월",
    icon: "/game-assets/events/activity_chest.webp",
    reward: "기념일 케이크(명성 버프) · 크로마틱 탈것 · 한정 아바타",
  },
  {
    name: "키퍼의 반란 (봄 축제)",
    period: "매년 4월",
    icon: "/game-assets/events/easter.webp",
    reward: "황금 달걀 수집 · 봄 토끼 탈것 · 한정 외형",
  },
  {
    name: "부활절 (봄의 의식)",
    period: "매년 3~4월",
    icon: "/game-assets/events/easter.webp",
    reward: "부활절 보물 상자 · 초콜릿 버프 음식",
  },
];

function formatClock(date: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function formatTimeOnly(date: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}

function nextUtcHourTimestamp(now: Date, targetUtcHour: number): Date {
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      targetUtcHour,
      0,
      0,
      0,
    ),
  );
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next;
}

function nextCastleTick(now: Date): Date {
  const h = now.getUTCHours();
  const nextSlot = Math.floor(h / 6) * 6 + 6;
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      0,
      0,
      0,
      0,
    ),
  );
  next.setUTCHours(nextSlot);
  return next;
}

function fmtCountdown(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function TimerPanel({
  detectedTimezone,
  server,
  setServer,
}: {
  detectedTimezone: string;
  server: ServerKey;
  setServer: (server: ServerKey) => void;
}) {
  const [timezone, setTimezone] = useState(detectedTimezone);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    if (!detectedTimezone)
      setTimezone(
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul",
      );
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [detectedTimezone]);
  const tz = timezone || "Asia/Seoul";
  const nextReset = now && nextUtcHourTimestamp(now, servers[server].utcHour);
  const nextCastle = now && nextCastleTick(now);
  return (
    <section
      className="panel-surface space-y-3 p-3 sm:p-4"
      aria-label="서버 일정"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-1 max-sm:w-full">
          {(Object.keys(servers) as ServerKey[]).map((s) => (
            <button
              key={s}
              onClick={() => setServer(s)}
              aria-pressed={s === server}
              className="min-h-10 rounded-lg border border-obsidian-700 px-3 text-xs font-bold text-slate-300 aria-pressed:border-amberforge-400 aria-pressed:bg-amberforge-400/10 aria-pressed:text-amberforge-300"
            >
              {servers[s].label}
            </button>
          ))}
        </div>
        <select
          aria-label="타임존 선택"
          value={tz}
          onChange={(e) => setTimezone(e.target.value)}
          className="max-w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 text-sm max-sm:w-full"
        >
          {!TIMEZONE_OPTIONS.some((t) => t.id === tz) && (
            <option value={tz}>{tz}</option>
          )}
          {TIMEZONE_OPTIONS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["일일 리셋", nextReset, "activity_chest", "text-amberforge-300"],
            ["성 정산 예상", nextCastle, "castle", "text-sky-300"],
          ] as const
        ).map(([label, when, icon, color]) => (
          <div
            key={icon}
            className="rounded-lg border border-obsidian-800 bg-obsidian-950 p-2.5 sm:p-4"
          >
            <h3 className="flex items-center gap-1 text-xs font-bold text-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt=""
                src={`/game-assets/events/${icon}.webp`}
                className="size-6 max-[360px]:hidden"
              />
              {label}
            </h3>
            <p
              className={
                color + " my-1 font-mono text-xl font-bold sm:text-3xl"
              }
            >
              {when && now
                ? fmtCountdown(when.getTime() - now.getTime())
                : "--:--:--"}
            </p>
            <div className="flex flex-wrap gap-x-2 text-xs tabular-nums">
              <strong>{when ? formatTimeOnly(when, tz) : "--:--"}</strong>
              <span className="text-slate-400">
                {when ? formatTimeOnly(when, "UTC") : "--:--"} UTC
              </span>
            </div>
          </div>
        ))}
      </div>
      {now&&<div id="planner" className="grid scroll-mt-24 gap-3 md:grid-cols-2">
        <h2 className="text-sm font-semibold text-amberforge-300 md:col-span-2">{servers[server].label} 개인 체크리스트 · 이 브라우저에 저장</h2>
        {[false,true].map(weekly=><Planner key={server+weekly} server={server} weekly={weekly} now={now.getTime()}/>)}
      </div>}
      <details className="text-xs text-slate-300">
        <summary className="cursor-pointer py-1 text-amberforge-300">
          <Clock className="mr-1 inline size-4" />
          현지 시각 · 정산 일정 · 도적 습격
        </summary>
        {now && nextCastle && (
          <div className="mt-2 space-y-2 leading-relaxed">
            <p>
              {tz} · {formatClock(now, tz)}
              <br />
              UTC · {formatClock(now, "UTC")}
            </p>
            <p>성 정산 예상 시각 · UTC 0시부터 6시간 간격으로 계산한 참고 일정입니다. 실제 정산은 게임 내에서 확인하세요.</p>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3].map((i) => {
                const at = new Date(nextCastle.getTime() + i * 21600000);
                return (
                  <span key={i} className="rounded bg-obsidian-950 px-2 py-1">
                    {formatTimeOnly(at, tz)} ({formatTimeOnly(at, "UTC")} UTC)
                  </span>
                );
              })}
            </div>
            <p>
              도적 습격은 레드존에서 불규칙하게 발생합니다. 시작 시각은 게임 내
              공지를 확인하세요.
            </p>
          </div>
        )}
      </details>
    </section>
  );
}

export function EventsBoard({
  detectedTimezone,
  initialServer,
}: {
  detectedTimezone: string;
  initialServer: ServerKey;
}) {
  const [server, setServer] = useState(initialServer);
  const [catalogTab, setCatalogTab] = useState<
    "activity" | "gathering" | "craft" | "seasonal"
  >("activity");
  const [query, setQuery] = useState("");
  usePageReturn("agg:events", { server, catalogTab, query }, saved => {
    setServer(saved.server);
    setCatalogTab(saved.catalogTab);
    setQuery(saved.query);
  });
  const q = query.trim().toLowerCase().replace(/\s+/g, "");
  const match = (s: string) => s.toLowerCase().replace(/\s+/g, "").includes(q);
  const activity = ACTIVITY_EVENTS.filter((e) => match(e.name + e.bonus));
  const gathering = GATHERING_EVENTS.filter((e) =>
    match(e.name + e.resource + e.bonus),
  );
  const craft = DAILY_CRAFT_CATEGORIES.filter(match);
  const seasonal = SEASONAL_EVENTS.filter((e) =>
    match(e.name + e.period + e.reward),
  );
  const count = {
    activity: activity.length,
    gathering: gathering.length,
    craft: craft.length,
    seasonal: seasonal.length,
  };
  return (
    <div className="atlas space-y-4">
      <section className="frontier build-banner">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1>이벤트 도감</h1>
          <Link
            href={`/?region=${server}#today`}
            className="text-xs font-bold text-amberforge-300"
          >
            오늘의 보너스 →
          </Link>
        </div>
        <p className="text-sm text-slate-200">
          지난 이벤트의 유형과 보상 예시입니다. 실제 일정과 수치는 회차마다 달라집니다.{" "}
          <a href={sourceUrl(server)} target="_blank" rel="noopener noreferrer" className="text-amberforge-300">
            {servers[server].label} 커뮤니티 집계 ↗
          </a>
        </p>
      </section>
      <TimerPanel
        detectedTimezone={detectedTimezone}
        server={server}
        setServer={setServer}
      />
      <section className="panel-surface space-y-3 p-3 sm:p-5">
        <div className="relative">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-amberforge-300"
          />
          <input
            type="search"
            aria-label="이벤트 검색"
            className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 pl-10 pr-3 text-sm"
            placeholder="이벤트·보상·제작 품목 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              { id: "activity", label: "활동 이벤트", icon: Flame },
              { id: "gathering", label: "채집 이벤트", icon: Pickaxe },
              { id: "craft", label: "제작·제련", icon: Hammer },
              { id: "seasonal", label: "시즌 이벤트", icon: Calendar },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-pressed={catalogTab === id}
              onClick={() => setCatalogTab(id)}
              className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-obsidian-700 text-xs font-bold text-slate-300 aria-pressed:border-amberforge-400 aria-pressed:bg-amberforge-400/10 aria-pressed:text-amberforge-300"
            >
              <Icon size={14} className="max-[360px]:hidden" />
              {label} {count[id]}
            </button>
          ))}
        </div>
        {count[catalogTab] === 0 && (
          <p role="status" className="py-4 text-center text-sm text-slate-300">
            이 유형에 검색 결과가 없습니다.{" "}
            <button
              className="text-amberforge-300"
              onClick={() => setQuery("")}
            >
              검색 초기화
            </button>
          </p>
        )}
        {catalogTab === "activity" && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activity.map((ev) => (
              <div
                key={ev.name}
                className="rounded-xl border border-obsidian-800 bg-obsidian-950 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-extrabold text-slate-100">{ev.name}</h3>
                  <span className="rounded bg-amberforge-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amberforge-300">
                    {ev.weight}
                  </span>
                </div>
                <p className="mt-1.5 font-semibold text-jade-400">{ev.bonus}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  지속 {ev.duration} · 쿨다운 {ev.cooldown}
                </p>
              </div>
            ))}
          </div>
        )}

        {catalogTab === "gathering" && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {gathering.map((ev) => (
              <div
                key={ev.name}
                className="flex items-start gap-3 rounded-xl border border-obsidian-800 bg-obsidian-950 p-3.5 text-xs"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    ev.name.includes("추적")
                      ? "/game-assets/events/tracking.webp"
                      : "/game-assets/events/gatherer.webp"
                  }
                  alt={ev.name}
                  className="size-10 shrink-0 rounded-lg border border-obsidian-700 bg-obsidian-900 object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-extrabold text-slate-100">{ev.name}</h3>
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                      {ev.chance}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {ev.resource}
                  </p>
                  <p className="mt-1 font-semibold text-jade-400">{ev.bonus}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    지속 {ev.duration} · 쿨다운 {ev.cooldown}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {catalogTab === "craft" && craft.length > 0 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-300">
              일일 제작·제련 보너스 대상 품목입니다.{" "}
              <Link href="/market" className="text-amberforge-300">
                제작 비용 계산 →
              </Link>
            </p>
            <div className="flex flex-wrap gap-2">
              {craft.map((cat) => (
                <span
                  key={cat}
                  className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs font-semibold text-slate-200"
                >
                  {cat}
                </span>
              ))}
            </div>
          </div>
        )}

        {catalogTab === "seasonal" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {seasonal.map((ev) => (
              <div
                key={ev.name}
                className="flex items-start gap-3.5 rounded-xl border border-obsidian-800 bg-obsidian-950 p-4 text-xs"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ev.icon}
                  alt={ev.name}
                  className="size-12 shrink-0 rounded-xl border border-obsidian-700 bg-obsidian-900 object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-amberforge-300">
                      {ev.name}
                    </h3>
                    <span className="badge-slate">{ev.period}</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-slate-300">
                    {ev.reward}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <div className="flex gap-4 text-sm text-amberforge-300">
        <Link href="/world">월드맵 →</Link>
        <Link href="/mobs">몬스터 도감 →</Link>
      </div>
    </div>
  );
}
