"use client";

import { useEffect, useState } from "react";

interface VisitorCounts {
  online: number;
  today: number;
}

const EVENT_NAME = "albiongg:visitors";

function randomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getOrCreateStorageId(storage: Storage, key: string): string {
  try {
    const existing = storage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const created = randomId();
    storage.setItem(key, created);
    return created;
  } catch {
    return randomId();
  }
}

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

    const sessionId = getOrCreateStorageId(
      window.sessionStorage,
      "albiongg_sid",
    );
    const visitorId = getOrCreateStorageId(
      window.localStorage,
      "albiongg_vid",
    );

    let cancelled = false;

    async function ping() {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/visitors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, visitorId }),
          cache: "no-store",
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: VisitorCounts;
        };
        if (!cancelled && json.ok && json.data) {
          setCounts(json.data);
          window.dispatchEvent(
            new CustomEvent(EVENT_NAME, { detail: json.data }),
          );
        }
      } catch {
        // Ignore transient network errors
      }
    }

    void ping();
    const timer = window.setInterval(() => void ping(), 45_000);
    const onVis = () => {
      if (document.visibilityState === "visible") void ping();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener(EVENT_NAME, onUpdate);
    };
  }, [passive]);

  if (!counts) return null;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-obsidian-700/80 bg-obsidian-950/90 px-3 py-1 text-[11px] font-medium text-slate-300 tabular-nums ${className}`}
      title="실시간 접속자 (최근 2분) · 오늘 누적 방문자 (한국 시간 기준)"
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
