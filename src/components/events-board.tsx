"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Flame,
  Globe2,
  Hammer,
  Pickaxe,
  Search,
  Sparkles,
} from "lucide-react";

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

type ServerKey = "asia" | "europe" | "americas";

const SERVER_RESET_UTC_HOUR: Record<ServerKey, { label: string; utcHour: number }> = {
  asia: { label: "아시아 (East)", utcHour: 0 },
  europe: { label: "유럽 (EU)", utcHour: 10 },
  americas: { label: "아메리카 (West)", utcHour: 10 },
};

const ACTIVITY_EVENTS = [
  { name: "명성 러시 (Fame Rush)", weight: "특별 이벤트", bonus: "모든 활동 명성 +25%", duration: "7일", cooldown: "비정기" },
  { name: "오픈월드 몹 명성 보너스", weight: "9.1%", bonus: "오픈월드 몹 처치 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "안개의 부름 (Call of the Mists)", weight: "9.1%", bonus: "안개(Mists) 몹 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "아발론의 길 보너스", weight: "9.1%", bonus: "아발론의 길 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "솔로 던전 보너스", weight: "9.1%", bonus: "솔로 무작위 던전 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "그룹 던전 보너스", weight: "9.1%", bonus: "그룹 무작위 던전 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "고정 던전 보너스", weight: "9.1%", bonus: "고정 던전(스태틱) 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "오염된 던전 (Corrupted)", weight: "9.1%", bonus: "오염된 던전 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "헬게이트 (Hellgates)", weight: "9.1%", bonus: "2v2 / 5v5 / 10v10 헬게이트 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "세력 전쟁 (Faction Warfare)", weight: "9.1%", bonus: "세력 포인트 획득량 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "수정 아레나 (Crystal Arena)", weight: "9.1%", bonus: "수정 아레나 보상·명성 보너스", duration: "2~3일", cooldown: "9일" },
  { name: "아발론 레이드 (엘리트 던전)", weight: "9.1%", bonus: "아발론 엘리트 던전 명성 +25%", duration: "2~3일", cooldown: "9일" },
  { name: "도적 습격 강화", weight: "특별 이벤트", bonus: "레드존 도적 습격 세력 포인트 보너스", duration: "2일", cooldown: "비정기" },
  { name: "보물 상자 러시", weight: "특별 이벤트", bonus: "오픈월드 보물 상자 스폰 빈도 증가", duration: "3일", cooldown: "비정기" },
];

const GATHERING_EVENTS = [
  { name: "광석 채집 보너스", resource: "광석 (Ore)", chance: "14.3%", bonus: "광석 채집 수확량 +20%", duration: "2~3일", cooldown: "19일" },
  { name: "목재 채집 보너스", resource: "목재 (Wood)", chance: "14.3%", bonus: "목재 채집 수확량 +20%", duration: "2~3일", cooldown: "19일" },
  { name: "섬유 채집 보너스", resource: "섬유 (Fiber)", chance: "14.3%", bonus: "섬유 채집 수확량 +20%", duration: "2~3일", cooldown: "19일" },
  { name: "가죽 채집 보너스", resource: "가죽 (Hide)", chance: "14.3%", bonus: "가죽 채집 수확량 +20%", duration: "2~3일", cooldown: "19일" },
  { name: "석재 채집 보너스", resource: "석재 (Stone)", chance: "14.3%", bonus: "석재 채집 수확량 +20%", duration: "2~3일", cooldown: "19일" },
  { name: "낚시 보너스", resource: "낚시 (Fishing)", chance: "14.3%", bonus: "낚시 수확량 +20%", duration: "2~3일", cooldown: "19일" },
  { name: "추적 사냥 (Tracking)", resource: "추적 (Tracking)", chance: "14.3%", bonus: "추적 사냥 명성·전리품 보너스", duration: "2~3일", cooldown: "19일" },
];

const DAILY_CRAFT_CATEGORIES = [
  "광석 제련", "목재 제련", "섬유 제련", "가죽 제련", "석재 제련",
  "도끼", "검", "단검", "창", "활", "석궁", "메이스", "해머", "쿼터스태프", "전투 장갑",
  "화염 지팡이", "냉기 지팡이", "저주 지팡이", "비전 지팡이", "신성 지팡이", "자연 지팡이", "변신 지팡이",
  "판금 투구", "판금 갑옷", "판금 신발",
  "가죽 후드", "가죽 재킷", "가죽 신발",
  "천 두건", "천 로브", "천 샌들",
  "보조무기 (방패·횃불·고서)", "가방", "망토", "채집 도구", "채집 장비", "요리 (음식)", "연금술 (물약)",
];

const SEASONAL_EVENTS = [
  { name: "크리스마스 (엉클 프로스트의 귀환)", period: "매년 12월", icon: "/game-assets/events/christmas.webp", reward: "크리스마스 전용 던전 · 눈덩이 · 한정 외형 · 우편 보상" },
  { name: "할로윈 (할로우폴의 공포)", period: "매년 10월~11월", icon: "/game-assets/events/halloween.webp", reward: "할로윈 전용 솔로/그룹 던전 · 한정 탈것 스킨" },
  { name: "알비온 온라인 기념일", period: "매년 7월", icon: "/game-assets/events/activity_chest.webp", reward: "기념일 케이크(명성 버프) · 크로마틱 탈것 · 한정 아바타" },
  { name: "키퍼의 반란 (봄 축제)", period: "매년 4월", icon: "/game-assets/events/easter.webp", reward: "황금 달걀 수집 · 봄 토끼 탈것 · 한정 외형" },
  { name: "부활절 (봄의 의식)", period: "매년 3~4월", icon: "/game-assets/events/easter.webp", reward: "부활절 보물 상자 · 초콜릿 버프 음식" },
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

export function EventsBoard({
  detectedCountry,
  detectedTimezone,
}: {
  detectedCountry: string | null;
  detectedTimezone: string;
}) {
  const [server, setServer] = useState<ServerKey>("asia");
  const [timezone, setTimezone] = useState(detectedTimezone);
  const [catalogTab, setCatalogTab] = useState<
    "activity" | "gathering" | "craft" | "seasonal"
  >("activity");
  const [craftQuery, setCraftQuery] = useState("");
  const [now, setNow] = useState(() => new Date());

  // Fallback to browser timezone when Cloudflare country header isn't present (local dev)
  useEffect(() => {
    if (!detectedCountry) {
      try {
        const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (browserTz) setTimezone(browserTz);
      } catch {}
    }
  }, [detectedCountry]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const resetInfo = SERVER_RESET_UTC_HOUR[server];
  const nextReset = useMemo(
    () => nextUtcHourTimestamp(now, resetInfo.utcHour),
    [now, resetInfo.utcHour],
  );
  const nextCastle = useMemo(() => nextCastleTick(now), [now]);

  const filteredCraftCats = useMemo(() => {
    const q = craftQuery.trim().toLowerCase();
    if (!q) return DAILY_CRAFT_CATEGORIES;
    return DAILY_CRAFT_CATEGORIES.filter((c) => c.toLowerCase().includes(q));
  }, [craftQuery]);

  const castleSchedule = useMemo(() => {
    return [0, 6, 12, 18].map((utcH) => {
      const d = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), utcH, 0, 0),
      );
      return {
        utc: `${String(utcH).padStart(2, "0")}:00 UTC`,
        local: formatTimeOnly(d, timezone),
      };
    });
  }, [now, timezone]);

  return (
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs tracking-[.22em] text-amberforge-400">
            ALBION · DAILY BONUSES &amp; EVENTS
          </p>
          <div className="flex gap-2 text-xs">
            <Link
              href="/world"
              className="rounded-lg border border-obsidian-700 bg-obsidian-950/80 px-3 py-1 font-semibold text-slate-200 hover:border-amberforge-400"
            >
              월드맵 · 추천 →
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
          일일 보너스 · 실시간 이벤트 타이머
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
          접속 지역(IP) 기준으로 자동 매칭된 현지 시각과{" "}
          <strong>UTC 표준시</strong>를 함께 표기합니다. 서버별 일일 점검·제작
          보너스 리셋, 성 정산 사이클, 활동·채집·시즌 이벤트 도감을 한눈에
          확인하세요.
        </p>
      </section>

      {/* Dual Clock + Server & Timezone Controls */}
      <section className="panel-surface flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <div className="rounded-xl border border-amberforge-500/35 bg-amberforge-500/10 px-4 py-2.5">
            <p className="text-[11px] font-semibold text-amberforge-300">
              내 지역 시각 ({detectedCountry ? `IP: ${detectedCountry} · ` : ""}
              {timezone})
            </p>
            <p className="mt-0.5 font-mono text-base font-extrabold text-slate-50">
              {formatClock(now, timezone)}
            </p>
          </div>
          <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 px-4 py-2.5">
            <p className="text-[11px] font-semibold text-slate-400">
              알비온 기준 시각 (UTC)
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-slate-200">
              {formatClock(now, "UTC")} UTC
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Globe2 className="h-4 w-4 text-amberforge-400" />
          {(["asia", "europe", "americas"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setServer(s)}
              className={`rounded-lg border px-3 py-1.5 font-bold ${
                server === s
                  ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                  : "border-obsidian-700 bg-obsidian-950 text-slate-300"
              }`}
            >
              {SERVER_RESET_UTC_HOUR[s].label}
            </button>
          ))}
          <select
            aria-label="타임존 선택"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100"
          >
            {TIMEZONE_OPTIONS.map((tz) => (
              <option key={tz.id} value={tz.id}>
                {tz.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Live Countdown Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="panel-surface space-y-2 p-5">
          <div className="flex items-center justify-between text-xs text-amberforge-400">
            <span className="inline-flex items-center gap-2 font-bold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/game-assets/events/activity_chest.webp"
                alt="일일 보너스"
                className="size-7 rounded-md border border-obsidian-700 bg-obsidian-950 object-contain"
              />
              일일 제작 보너스 · 점검 리셋
            </span>
            <span className="badge-amber">{resetInfo.label}</span>
          </div>
          <p className="font-mono text-3xl font-extrabold text-slate-50 tabular-nums">
            {fmtCountdown(nextReset.getTime() - now.getTime())}
          </p>
          <p className="text-xs text-slate-300 tabular-nums">
            다음 리셋: <strong>{formatTimeOnly(nextReset, timezone)}</strong>{" "}
            ({timezone.split("/")[1] ?? timezone}) ·{" "}
            <span className="text-slate-400">
              {String(resetInfo.utcHour).padStart(2, "0")}:00 UTC
            </span>
          </p>
          <p className="text-[11px] text-slate-400">
            매일 점검 시 38개 중 2개 제작/제련 카테고리에 +10% (90%) 또는 +20%
            (10%) 보너스가 적용됩니다.
          </p>
        </div>

        <div className="panel-surface space-y-2 p-5">
          <div className="flex items-center justify-between text-xs text-sky-400">
            <span className="inline-flex items-center gap-2 font-bold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/game-assets/events/castle.webp"
                alt="성 정산"
                className="size-7 rounded-md border border-obsidian-700 bg-obsidian-950 object-contain"
              />
              성 (Castle) · 전초기지 정산
            </span>
            <span className="badge-slate">6시간 주기</span>
          </div>
          <p className="font-mono text-3xl font-extrabold text-sky-300 tabular-nums">
            {fmtCountdown(nextCastle.getTime() - now.getTime())}
          </p>
          <p className="text-xs text-slate-300 tabular-nums">
            다음 정산: <strong>{formatTimeOnly(nextCastle, timezone)}</strong> ·{" "}
            <span className="text-slate-400">
              {String(nextCastle.getUTCHours()).padStart(2, "0")}:00 UTC
            </span>
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-slate-400 tabular-nums">
            {castleSchedule.map((c) => (
              <span
                key={c.utc}
                className="rounded border border-obsidian-800 bg-obsidian-950 px-1.5 py-0.5"
              >
                {c.local} ({c.utc.slice(0, 5)})
              </span>
            ))}
          </div>
        </div>

        <div className="panel-surface space-y-2 p-5">
          <div className="flex items-center justify-between text-xs text-crimson-400">
            <span className="inline-flex items-center gap-2 font-bold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/game-assets/events/faction_warfare.webp"
                alt="도적 습격"
                className="size-7 rounded-md border border-obsidian-700 bg-obsidian-950 object-contain"
              />
              도적 습격 (Bandit Assault)
            </span>
            <span className="badge-warn">레드존 팩션전</span>
          </div>
          <p className="text-lg font-extrabold text-slate-100">
            4~6시간 간격 랜덤 발생
          </p>
          <p className="text-xs leading-relaxed text-slate-300">
            발생 15분 전 인게임 공지 후 1시간 동안 레드존 전역 전초기지가
            도적에게 점령되며, 탈환 시 대량의 세력 포인트를 획득할 수 있습니다.
          </p>
          <p className="text-[11px] text-slate-400">
            <Clock className="mr-1 inline h-3 w-3" />
            인게임 우측 상단 활동 패널에서 진행 중인 일일 보너스 2종과 순환
            이벤트를 함께 확인하세요.
          </p>
        </div>
      </div>

      {/* Official Event & Daily Bonus Catalog */}
      <section className="panel-surface space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-obsidian-800 pb-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "activity", label: "활동 이벤트 (14)", icon: Flame },
                { id: "gathering", label: "채집 이벤트 (7)", icon: Pickaxe },
                { id: "craft", label: "일일 제작 보너스 (38)", icon: Hammer },
                { id: "seasonal", label: "시즌 이벤트 (5)", icon: Calendar },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCatalogTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                    catalogTab === t.id
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  <Icon size={14} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {catalogTab === "activity" && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACTIVITY_EVENTS.map((ev) => (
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
            {GATHERING_EVENTS.map((ev) => (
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
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-slate-100">{ev.name}</h3>
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                      {ev.chance}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{ev.resource}</p>
                  <p className="mt-1 font-semibold text-jade-400">{ev.bonus}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    지속 {ev.duration} · 쿨다운 {ev.cooldown}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {catalogTab === "craft" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-obsidian-800 bg-obsidian-950/70 p-3.5 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <Sparkles className="h-4 w-4 text-amberforge-400" />
                <span>
                  매일 점검 시 38개 중 <strong>2개 카테고리</strong> 선정 ·{" "}
                  <strong className="text-amberforge-300">+10% (90%)</strong>{" "}
                  또는{" "}
                  <strong className="text-jade-400">+20% 희귀 (10%)</strong> ·
                  카테고리당 일일 확률 약 5.3%
                </span>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={craftQuery}
                  onChange={(e) => setCraftQuery(e.target.value)}
                  placeholder="카테고리 검색..."
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-900 py-1.5 pl-8 pr-3 text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {filteredCraftCats.map((cat) => (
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
            {SEASONAL_EVENTS.map((ev) => (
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
                  <div className="flex items-center justify-between gap-2">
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
    </div>
  );
}
