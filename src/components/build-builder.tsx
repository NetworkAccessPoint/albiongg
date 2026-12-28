"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { Check, Coins, Copy, RefreshCw, Shield, Wrench } from "lucide-react";
import gearKo from "@/lib/albion/gear-ko.json";
import weaponsKo from "@/lib/albion/weapons-ko.json";
import type { AlbionRegion } from "@/lib/albion/types";

type SlotKey = "w" | "o" | "h" | "a" | "s" | "c" | "f" | "p";

interface Option {
  code: string;
  label: string;
  fixedTier?: boolean;
}

const WEAPON_OPTIONS: Option[] = Object.entries(
  weaponsKo as Record<string, string>,
)
  .filter(([k]) => !k.includes("_TOOL_"))
  .map(([code, label]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const GEAR_ENTRIES = Object.entries(gearKo as Record<string, string>);

const OFFHAND_OPTIONS: Option[] = GEAR_ENTRIES.filter(([k]) =>
  k.startsWith("OFF_"),
)
  .map(([code, label]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const HEAD_OPTIONS: Option[] = GEAR_ENTRIES.filter(
  ([k]) => k.startsWith("HEAD_") && !k.includes("_GATHERER_"),
)
  .map(([code, label]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const ARMOR_OPTIONS: Option[] = GEAR_ENTRIES.filter(
  ([k]) => k.startsWith("ARMOR_") && !k.includes("_GATHERER_"),
)
  .map(([code, label]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const SHOES_OPTIONS: Option[] = GEAR_ENTRIES.filter(
  ([k]) => k.startsWith("SHOES_") && !k.includes("_GATHERER_"),
)
  .map(([code, label]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const CAPE_OPTIONS: Option[] = GEAR_ENTRIES.filter(
  ([k]) =>
    (k === "CAPE" || k.startsWith("CAPEITEM_")) && !k.endsWith("_BP"),
)
  .map(([code, label]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const FOOD_OPTIONS: Option[] = GEAR_ENTRIES.filter(([k]) =>
  k.includes("_MEAL_"),
)
  .map(([code, label]) => ({ code, label, fixedTier: true }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const POTION_OPTIONS: Option[] = GEAR_ENTRIES.filter(([k]) =>
  k.includes("_POTION_"),
)
  .map(([code, label]) => ({ code, label, fixedTier: true }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const SLOT_CONFIG: Array<{
  key: SlotKey;
  label: string;
  options: Option[];
  optional?: boolean;
}> = [
  { key: "w", label: "주무기", options: WEAPON_OPTIONS },
  { key: "o", label: "보조무기", options: OFFHAND_OPTIONS, optional: true },
  { key: "h", label: "머리", options: HEAD_OPTIONS },
  { key: "a", label: "갑옷", options: ARMOR_OPTIONS },
  { key: "s", label: "신발", options: SHOES_OPTIONS },
  { key: "c", label: "망토", options: CAPE_OPTIONS },
  { key: "f", label: "음식", options: FOOD_OPTIONS, optional: true },
  { key: "p", label: "포션", options: POTION_OPTIONS, optional: true },
];

const TIER_PRESETS = [
  { label: "4.1 (입문/저예산)", tier: 4, enchant: 1 },
  { label: "5.1 (가성비)", tier: 5, enchant: 1 },
  { label: "6.0 (표준)", tier: 6, enchant: 0 },
  { label: "6.1 (소규모 표준)", tier: 6, enchant: 1 },
  { label: "7.1 (중상급)", tier: 7, enchant: 1 },
  { label: "8.0 (고티어)", tier: 8, enchant: 0 },
  { label: "8.1 (스태틱/고투자)", tier: 8, enchant: 1 },
  { label: "8.3 (최상위)", tier: 8, enchant: 3 },
];

function toFullItemId(
  code: string,
  tier: number,
  enchant: number,
  fixedTier?: boolean,
): string {
  if (!code) return "";
  if (fixedTier || /^T\d+_/.test(code)) return code;
  return enchant > 0 ? `T${tier}_${code}@${enchant}` : `T${tier}_${code}`;
}

export interface BuildBuilderInitial {
  region: AlbionRegion;
  title: string;
  note: string;
  tier: number;
  enchant: number;
  slots: Record<SlotKey, string>;
}

export function BuildBuilder({ initial }: { initial: BuildBuilderInitial }) {
  const [region, setRegion] = useState<AlbionRegion>(initial.region);
  const [title, setTitle] = useState(initial.title);
  const [note, setNote] = useState(initial.note);
  const [tier, setTier] = useState(initial.tier);
  const [enchant, setEnchant] = useState(initial.enchant);
  const [slots, setSlots] = useState<Record<SlotKey, string>>(initial.slots);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [copied, setCopied] = useState(false);

  const isTwoHanded = slots.w.startsWith("2H_");

  const resolvedIds = useMemo(() => {
    const out: Record<SlotKey, string> = {
      w: "",
      o: "",
      h: "",
      a: "",
      s: "",
      c: "",
      f: "",
      p: "",
    };
    for (const cfg of SLOT_CONFIG) {
      if (cfg.key === "o" && isTwoHanded) continue;
      const code = slots[cfg.key];
      const opt = cfg.options.find((o) => o.code === code);
      out[cfg.key] = toFullItemId(code, tier, enchant, opt?.fixedTier);
    }
    return out;
  }, [slots, tier, enchant, isTwoHanded]);

  useEffect(() => {
    const ids = Object.values(resolvedIds).filter(Boolean);
    if (ids.length === 0) return;
    let cancelled = false;
    setLoadingPrices(true);
    fetch(
      `/api/market/prices?region=${region}&items=${encodeURIComponent(ids.join(","))}`,
      { cache: "no-store" },
    )
      .then((r) => r.json())
      .then((json: { ok: boolean; data?: Record<string, number> }) => {
        if (!cancelled && json.ok && json.data) setPrices(json.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPrices(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, resolvedIds]);

  const totalSilver = useMemo(() => {
    let sum = 0;
    for (const id of Object.values(resolvedIds)) {
      if (id && prices[id]) sum += prices[id];
    }
    return sum;
  }, [resolvedIds, prices]);

  async function handleCopyLink() {
    const params = new URLSearchParams({
      region,
      tier: String(tier),
      enchant: String(enchant),
    });
    if (title.trim()) params.set("title", title.trim());
    if (note.trim()) params.set("note", note.trim());
    for (const cfg of SLOT_CONFIG) {
      if (cfg.key === "o" && isTwoHanded) continue;
      if (slots[cfg.key]) params.set(cfg.key, slots[cfg.key]);
    }
    const shareUrl = `${window.location.origin}/builder?${params.toString()}`;
    window.history.replaceState(null, "", `/builder?${params.toString()}`);
    await navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <p className="text-xs tracking-[.22em] text-amberforge-400">
          ALBION · BUILD BUILDER
        </p>
        <h1 className="my-3 text-3xl font-extrabold text-slate-50">
          빌드 빌더 · 세팅 공유
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
          원하는 장비 조합과 티어·인챈트를 선택하면 도시별 최저가 기준 예상
          실버가 자동 계산됩니다. 링크를 복사해 길드원이나 파티원에게 바로
          공유하세요.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Gear Picker */}
        <section className="panel-surface space-y-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Wrench className="h-4 w-4 text-amberforge-400" />
              장비 구성 선택
            </h2>
            <div className="flex items-center gap-1.5">
              {(
                [
                  ["asia", "아시아"],
                  ["europe", "유럽"],
                  ["americas", "아메리카"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRegion(id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                    region === id
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Tier Preset Pills */}
          <div className="flex flex-wrap gap-1.5">
            {TIER_PRESETS.map((p) => {
              const active = tier === p.tier && enchant === p.enchant;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTier(p.tier);
                    setEnchant(p.enchant);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {SLOT_CONFIG.map((cfg) => {
              const disabled = cfg.key === "o" && isTwoHanded;
              return (
                <label key={cfg.key} className="space-y-1 text-xs">
                  <span className="text-slate-400">
                    {cfg.label}
                    {disabled ? " (양손 무기 장착 중)" : ""}
                  </span>
                  <select
                    disabled={disabled}
                    value={disabled ? "" : slots[cfg.key]}
                    onChange={(e) =>
                      setSlots((prev) => ({
                        ...prev,
                        [cfg.key]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 disabled:opacity-40"
                  >
                    {(cfg.optional || disabled) && <option value="">없음</option>}
                    {cfg.options.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>

          <div className="space-y-3 border-t border-obsidian-800 pt-4">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">빌드 제목 (공유 시 표시)</span>
              <input
                type="text"
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 길드 ZvZ 렐름브레이커 필수 세팅"
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">스킬 · 운영 메모</span>
              <textarea
                rows={3}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="예: Q3 / W2 / 기사 헬멧은 카운트 2에 사용"
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100"
              />
            </label>
          </div>
        </section>

        {/* Right: Visual Loadout Card + Live Price + Share */}
        <aside className="panel-surface flex flex-col justify-between space-y-5 p-5 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="badge-amber">
                  T{tier}.{enchant} 세팅
                </span>
                <h2 className="mt-1.5 text-xl font-extrabold text-slate-50">
                  {title.trim() || "커스텀 빌드"}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "링크 복사됨!" : "공유 링크 복사"}
              </button>
            </div>

            {note.trim() && (
              <p className="rounded-lg border border-obsidian-800 bg-obsidian-950/70 p-3 text-xs leading-relaxed text-slate-300">
                {note}
              </p>
            )}

            <div className="space-y-2">
              {SLOT_CONFIG.map((cfg) => {
                const fullId = resolvedIds[cfg.key];
                const opt = cfg.options.find((o) => o.code === slots[cfg.key]);
                const price = fullId ? prices[fullId] : undefined;
                return (
                  <div
                    key={cfg.key}
                    className="flex items-center gap-3 rounded-lg border border-obsidian-800 bg-obsidian-950/70 px-3 py-2"
                  >
                    <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-obsidian-700 bg-obsidian-900">
                      {fullId ? (
                        <Image
                          unoptimized
                          src={`https://render.albiononline.com/v1/item/${fullId}.png?size=96`}
                          alt={opt?.label ?? cfg.label}
                          width={40}
                          height={40}
                        />
                      ) : (
                        <Shield className="h-4 w-4 text-slate-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-slate-400">{cfg.label}</p>
                      <p className="truncate text-xs font-bold text-slate-100">
                        {fullId ? (opt?.label ?? fullId) : "—"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-amberforge-300 tabular-nums">
                      {price ? `${price.toLocaleString("ko-KR")}` : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-amberforge-500/30 bg-amberforge-500/10 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amberforge-300">
                <Coins className="h-4 w-4" />
                예상 총 세팅 비용 (왕실 도시 최저가 합산)
              </span>
              {loadingPrices && (
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-amberforge-400" />
              )}
            </div>
            <p className="mt-1 text-2xl font-extrabold text-slate-50 tabular-nums">
              {totalSilver > 0
                ? `${totalSilver.toLocaleString("ko-KR")} 실버`
                : "시세 집계 중..."}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
