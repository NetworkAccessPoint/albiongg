"use client";
import {useRouter} from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import { CalendarDays } from "lucide-react";
import {
  servers,
  sourceUrl,
  type ServerKey,
  type TodayBonuses,
} from "@/lib/albion/bonus-servers";

function DailyReport({ region }: { region: ServerKey }) {
  const [data, setData] = useState<TodayBonuses | null>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function load() {
      let next: TodayBonuses | null = null;
      try {
        const resp = await fetch("/api/bonuses?region=" + region, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (resp.ok) next = await resp.json();
      } catch {}
      if (controller.signal.aborted) return;
      if (next && next.expires <= Date.now()) next = null;
      setData(next);
      const wait = next ? Math.min(300000, next.expires - Date.now()) : 60000;
      timer = window.setTimeout(() => {
        if (next && next.expires <= Date.now()) setData(undefined);
        void load();
      }, wait);
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [region, retry]);
  if (data === undefined)
    return (
      <p role="status" className="py-2 text-sm text-slate-400">
        서버별 보너스 확인 중…
      </p>
    );
  if (!data)
    return (
      <p role="status" className="text-sm text-slate-300">
        오늘 기록을 확인할 수 없습니다.{" "}
        <button
          className="text-amberforge-300"
          onClick={() => {
            setData(undefined);
            setRetry((n) => n + 1);
          }}
        >
          다시 조회
        </button>
      </p>
    );
  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2" aria-live="polite">
      <p className="text-xs text-slate-400 sm:col-span-2">
        {servers[region].label} · 다음 갱신 기준 {new Date(data.expires).toLocaleString("ko-KR", {
          timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
        })} (한국 시간)
      </p>
      {(
        [
          ["제작·제련", data.production, "text-amberforge-300"],
          ["진행 중인 이벤트", data.events, "text-jade-300"],
        ] as const
      ).map(([title, list, color]) => (
        <div key={title} className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">{title}</span>
          {list.length ? (
            list.map((item) => (
              <strong
                key={item}
                className={color + " rounded-md bg-obsidian-950 px-2 py-1.5"}
              >
                {item}
              </strong>
            ))
          ) : (
            <span className="text-slate-300">집계 대기</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function TodayBonuses({ initialRegion }: { initialRegion: ServerKey }) {
  const region=initialRegion;
  const router=useRouter();
  return (
    <section
      id="today"
      aria-label="오늘의 보너스와 이벤트"
      className="panel-surface mt-6 scroll-mt-20 space-y-3 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-amberforge-200">
          <CalendarDays size={18} />
          오늘의 보너스와 이벤트
        </h2>
        <div className="flex gap-1">
          {(Object.keys(servers) as ServerKey[]).map((r) => (
            <button
              key={r}
              onClick={() => {
                document.cookie="agg-region="+r+"; Max-Age=31536000; Path=/; SameSite=Lax";
                router.replace("/?region="+r,{scroll:false});
              }}
              aria-pressed={region === r}
              className="min-h-9 rounded-md border border-obsidian-700 px-3 text-xs font-bold text-slate-300 aria-pressed:border-amberforge-400 aria-pressed:bg-amberforge-400/10 aria-pressed:text-amberforge-300"
            >
              {servers[r].label}
            </button>
          ))}
        </div>
      </div>
      <DailyReport key={region} region={region} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-obsidian-800 pt-2 text-xs">
        <a
          href={sourceUrl(region)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-400"
        >
          Albion Butler · 커뮤니티 집계 ↗
        </a>
        <Link className="p-2 text-amberforge-300" href={"/events?region="+region+"#planner"}>나의 일정</Link>
        <Link href={"/events?region=" + region} className="text-amberforge-300">
          이벤트 도감 · 일정 →
        </Link>
      </div>
    </section>
  );
}
