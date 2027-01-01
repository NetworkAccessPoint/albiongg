"use client";

import { useState, useEffect } from "react";
import { Star, X, Swords, UserRound, Shield } from "lucide-react";
import Link from "next/link";
import { z } from "zod";

const entry = z
  .object({
    region: z.enum(["asia", "americas", "europe"]),
    guild: z.string().min(1).max(100).optional(),
    name: z.string().min(1).max(64).optional(),
    profile: z.boolean().optional(),
    battle: z.number().int().positive().safe().optional(),
  })
  .refine((x) => x.battle || x.name || x.guild);
type Entry = z.infer<typeof entry>;
const key = "albiongg.bookmarks.v1";
const labels = { asia: "아시아", americas: "아메리카", europe: "유럽" };
function href({ region, name, battle, guild, profile }: Entry) {
  if (profile && name) return "/characters/" + region + "/" + encodeURIComponent(name);
  const params = new URLSearchParams({ region });
  if (guild) params.set("guild",guild);
  if (name) params.set("q", name);
  if (battle) params.set(name ? "battle" : "id", String(battle));
  return (
    (name ? "/live?" : "/battles?") +
    params.toString() +
    (battle && name ? "#report" : "")
  );
}
function read() {
  const rows: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows)) return [];
  return rows.flatMap(row => {
    const item = entry.safeParse(row);
    return item.success ? [item.data] : [];
  });
}
function useBookmarks() {
  const [items, setItems] = useState<Entry[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    function refresh() {
      try {
        setItems(read());
      } catch {
        setError(true);
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener(key, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(key, refresh);
    };
  }, []);
  function toggle(item: Entry) {
    try {
      const current = read();
      const filtered = current.filter((x) => href(x).toLowerCase() !== href(item).toLowerCase());
      if (filtered.length === current.length) filtered.unshift(item);
      localStorage.setItem(key, JSON.stringify(filtered));
      window.dispatchEvent(new Event(key));
    } catch {
      setError(true);
    }
  }
  return { items, toggle, error };
}
export function Bookmark({ compact, ...item }: Entry & { compact?: boolean }) {
  const { items, toggle, error } = useBookmarks();
  const saved = items.some((x) => href(x).toLowerCase() === href(item).toLowerCase());
  if (error)
    return <span className="text-xs text-slate-400">브라우저 저장 불가</span>;
  return (
    <button
      type="button"
      aria-label={compact ? [labels[item.region], item.guild ? "길드" : "캐릭터", item.guild ?? item.name, "즐겨찾기"].join(" ") : undefined}
      className={(compact ? "p-2" : "badge-slate py-2") + " aria-pressed:text-amberforge-400"}
      aria-pressed={saved}
      onClick={() => toggle(item)}
    >
      <Star size={14} fill={saved ? "currentColor" : "none"} />
      {!compact && <>{item.guild ? "길드" : item.battle ? "전투" : "캐릭터"} {saved ? "저장됨" : "저장"}</>}
    </button>
  );
}
export function Bookmarks({ showEmpty = false }: { showEmpty?: boolean }) {
  const { items, toggle, error } = useBookmarks();
  if (!items.length)
    return showEmpty ? (
      <div>
        <h2 className="mb-3 font-bold">저장한 기록</h2>
        <p className="text-sm text-slate-300">
          캐릭터, 길드, 전투 화면에서 별을 누르면 여기에 저장됩니다.
        </p>
      </div>
    ) : null;
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-bold">
        <Star size={17} className="text-amberforge-400" />이 브라우저에 저장한
        기록
      </h2>
      {error && <p role="alert">저장한 기록을 변경하지 못했습니다.</p>}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const title = [item.guild && "길드 · "+item.guild, item.name, item.battle && "전투 #" + item.battle]
            .filter(Boolean)
            .join(" · ");
          return (
            <div
              key={href(item)}
              className="panel-surface flex items-center text-sm"
            >
              <Link
                className="flex min-w-0 break-all flex-1 items-center gap-2 p-4 hover:text-amberforge-400"
                href={href(item)}
                prefetch={false}
              >
                {item.battle ? <Swords size={17} /> : item.guild ? <Shield size={17} /> : <UserRound size={17} />}
                <span>
                  <span className="block text-xs text-slate-400">
                    {labels[item.region]}
                  </span>
                  {title}
                </span>
              </Link>
              <button
                className="p-3 text-slate-400 hover:text-white"
                aria-label={title + " 저장 해제"}
                onClick={() => toggle(item)}
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
