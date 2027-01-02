"use client";

import { useEffect, useState } from "react";

interface VisitorCounts {
  online: number;
  today: number;
}

const EVENT_NAME = "albiongg:visitors";

export function VisitorCounter({
  passive = false,
  className = "",
}: {
  passive?: boolean;
  className?: string;
}) {
  const [counts, setCounts] = useState<VisitorCounts | null>(null);

  useEffect(() => {
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<VisitorCounts>).detail;
      if (detail) setCounts(detail);
    };
    window.addEventListener(EVENT_NAME, onUpdate);

    if (passive) {
      return () => window.removeEventListener(EVENT_NAME, onUpdate);
    }

    let cancelled = false;
    let sequence = 0;
    let lastSent = -Infinity;

    async function ping(active = false) {
      if (document.visibilityState !== "visible") return;
      const current = ++sequence;
      if (active) lastSent = performance.now();
      try {
        const res = await fetch("/api/visitors", {
          method: active ? "POST" : "GET",
          headers: active ? { "X-Visitor-Activity": "1" } : {},
          cache: "no-store",
          keepalive: active,
        });
        if (res.status === 204 || !res.ok) return;
        const json = (await res.json()) as {
          ok: boolean;
          data?: VisitorCounts;
        };
        if (!cancelled && current === sequence && json.ok && json.data) {
          setCounts(json.data);
          window.dispatchEvent(
            new CustomEvent(EVENT_NAME, { detail: json.data }),
          );
        }
      } catch {
        // Ignore transient network errors
      }
    }

    const events = ["pointerdown", "keydown", "wheel", "touchstart", "click"];
    const onActivity = (event: Event) => {
      if (!event.isTrusted || navigator.webdriver || document.visibilityState !== "visible") return;
      if (performance.now() - lastSent >= 30_000) void ping(true);
    };
    for (const event of events) window.addEventListener(event, onActivity, { passive: true });
    let dwell: number | undefined;
    const onVis = () => {
      window.clearTimeout(dwell);
      if (document.visibilityState !== "visible") return;
      void ping();
      if (!navigator.webdriver && lastSent === -Infinity) {
        dwell = window.setTimeout(() => {
          if (lastSent === -Infinity) void ping(true);
        }, 15_000);
      }
    };
    onVis();
    const timer = window.setInterval(() => void ping(), 45_000);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      for (const event of events) window.removeEventListener(event, onActivity);
      window.clearInterval(timer);
      window.clearTimeout(dwell);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener(EVENT_NAME, onUpdate);
    };
  }, [passive]);

  if (!counts) return null;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-obsidian-700/80 bg-obsidian-950/90 px-3 py-1 text-[11px] font-medium text-slate-300 tabular-nums ${className}`}
      title="실시간 접속자 · 오늘 누적 방문자 (한국 시간 기준)"
    >
      <span className="inline-flex items-center gap-1.5">
        <span className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-jade-400 opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-jade-400" />
        </span>
        실시간 <strong className="text-jade-400">{counts.online.toLocaleString("ko-KR")}</strong>
      </span>
      <span className="text-obsidian-600">·</span>
      <span>
        오늘 <strong className="text-amberforge-300">{counts.today.toLocaleString("ko-KR")}</strong>
      </span>
    </div>
  );
}
