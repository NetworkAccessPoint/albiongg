"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { recentSearches, searchHref, type RecentSearch } from "@/lib/albion/recent-searches";
import { Bookmark } from "./bookmarks";

const key = "agg:recent";
const servers = { asia: "아시아", americas: "아메리카", europe: "유럽", all: "전체" };

function read() {
  try {
    return recentSearches(JSON.parse(localStorage.getItem(key) ?? "[]"));
  } catch {
    return [];
  }
}

function save(items: RecentSearch[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    window.dispatchEvent(new Event(key));
  } catch {
    window.dispatchEvent(new Event(key + ":error"));
  }
}

export function rememberSearch(name: string, server: string, kind: RecentSearch["kind"] = "character") {
  save(recentSearches([{ name, server, kind }, ...read()]));
}

export function RememberGuild({ name, server }: { name: string; server: string }) {
  useEffect(() => { rememberSearch(name, server, "guild"); }, [name, server]);
  return null;
}

export function RecentSearches() {
  const [items, setItems] = useState<RecentSearch[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    const refresh = () => { setItems(read()); setError(false); };
    const failed = () => setError(true);
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener(key, refresh);
    window.addEventListener(key + ":error", failed);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(key, refresh);
      window.removeEventListener(key + ":error", failed);
    };
  }, []);
  if (!items.length && !error) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-slate-400">최근 검색</span>
      {error && <span role="alert">브라우저에서 검색 기록을 변경할 수 없습니다.</span>}
      {items.map(item => {
        const { name, server, kind } = item;
        const label = (kind === "guild" ? "길드" : "캐릭터") + " · " + name + " · " + servers[server];
        return (
          <div key={searchHref(item)} className="badge-slate max-w-full">
            <Link prefetch={false} className="min-w-0 break-all py-2 hover:underline" href={searchHref(item)}>{label}</Link>
            {server !== "all" && <Bookmark region={server} compact {...(kind === "guild" ? { guild: name } : { name, profile: kind === "profile" })} />}
            <button className="p-2 hover:text-white" aria-label={label + " 기록 지우기"}
              onClick={() => save(read().filter(i => searchHref(i) !== searchHref(item)))}>
              <X size={14} />
            </button>
          </div>
        );
      })}
      {items.length > 0 && <button className="p-2 text-slate-400 underline" onClick={() => save([])}>검색 기록 삭제</button>}
    </div>
  );
}
