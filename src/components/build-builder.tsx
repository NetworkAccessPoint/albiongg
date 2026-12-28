"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Coins,
  Copy,
  GripVertical,
  RefreshCw,
  Search,
  Shield,
  Trash2,
} from "lucide-react";
import gearKo from "@/lib/albion/gear-ko.json";
import weaponsKo from "@/lib/albion/weapons-ko.json";
import type { AlbionRegion } from "@/lib/albion/types";

export type SlotKey = "w" | "o" | "h" | "a" | "s" | "c" | "f" | "p";

export interface EquippedSlotState {
  code: string; // base code without tier/enchant (or fixed-tier code for food/potion)
  tier: number; // 4..8
  enchant: number; // 0..4
}

export interface BuildBuilderInitial {
  region: AlbionRegion;
  title: string;
  note: string;
  slots: Record<SlotKey, EquippedSlotState>;
}

interface CatalogOption {
  code: string;
  label: string;
  slot: SlotKey;
  subGroup?: string;
  fixedTier?: boolean;
}

function inferWeaponGroup(code: string): string {
  const id = code.toUpperCase();
  if (/AXE|BEARPAWS|HALBERD|SCYTHE/.test(id)) return "도끼";
  if (/SWORD|CLAYMORE|CLEAVER|SCIMITAR/.test(id)) return "검";
  if (/DAGGER|CLAW|RAPIER|SICKLE/.test(id)) return "단검";
  if (/SPEAR|GLAIVE|TRIDENT|HARPOON/.test(id)) return "창";
  if (/BOW/.test(id) && !/CROSSBOW/.test(id)) return "활";
  if (/CROSSBOW/.test(id)) return "석궁";
  if (/FIRESTAFF|FIRE_RINGPAIR|INFERNO/.test(id)) return "화염";
  if (/FROSTSTAFF|ICECRYSTAL|GLACIAL|ICEGAUNTLETS/.test(id)) return "냉기";
  if (/CURSEDSTAFF|DEMONIC|SKULLORB/.test(id)) return "저주";
  if (/HOLY|DIVINE/.test(id)) return "신성";
  if (/NATURE|WILDSTAFF/.test(id)) return "자연";
  if (/ARCANE|ENIGMATIC/.test(id)) return "비전";
  if (/MACE|FLAIL|ROCKMACE/.test(id)) return "메이스";
  if (/HAMMER|RAM_KEEPER/.test(id)) return "해머";
  if (/QUARTERSTAFF|COMBATSTAFF|DOUBLEBLADED|IRONCLAD|TWINSCYTHE|ROCKSTAFF/.test(id))
    return "쿼터스태프";
  if (/KNUCKLES|IRONGAUNTLETS/.test(id)) return "장갑";
  if (/SHAPESHIFTER/.test(id)) return "변신";
  return "기타";
}

function inferArmorGroup(code: string): string {
  if (code.includes("_CLOTH_")) return "천";
  if (code.includes("_LEATHER_")) return "가죽";
  if (code.includes("_PLATE_")) return "판금";
  return "기타";
}

const GEAR_ENTRIES = Object.entries(gearKo as Record<string, string>);

const CATALOG_BY_SLOT: Record<SlotKey, CatalogOption[]> = {
  w: Object.entries(weaponsKo as Record<string, string>)
    .filter(([k]) => !k.includes("_TOOL_"))
    .map(([code, label]) => ({
      code,
      label,
      slot: "w" as const,
      subGroup: inferWeaponGroup(code),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
  o: GEAR_ENTRIES.filter(([k]) => k.startsWith("OFF_"))
    .map(([code, label]) => ({ code, label, slot: "o" as const }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
  h: GEAR_ENTRIES.filter(
    ([k]) => k.startsWith("HEAD_") && !k.includes("_GATHERER_"),
  )
    .map(([code, label]) => ({
      code,
      label,
      slot: "h" as const,
      subGroup: inferArmorGroup(code),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
  a: GEAR_ENTRIES.filter(
    ([k]) => k.startsWith("ARMOR_") && !k.includes("_GATHERER_"),
  )
    .map(([code, label]) => ({
      code,
      label,
      slot: "a" as const,
      subGroup: inferArmorGroup(code),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
  s: GEAR_ENTRIES.filter(
    ([k]) => k.startsWith("SHOES_") && !k.includes("_GATHERER_"),
  )
    .map(([code, label]) => ({
      code,
      label,
      slot: "s" as const,
      subGroup: inferArmorGroup(code),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
  c: GEAR_ENTRIES.filter(
    ([k]) => (k === "CAPE" || k.startsWith("CAPEITEM_")) && !k.endsWith("_BP"),
  )
    .map(([code, label]) => ({ code, label, slot: "c" as const }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
  f: GEAR_ENTRIES.filter(([k]) => k.includes("_MEAL_"))
    .map(([code, label]) => ({
      code,
      label,
      slot: "f" as const,
      fixedTier: true,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
  p: GEAR_ENTRIES.filter(([k]) => k.includes("_POTION_"))
    .map(([code, label]) => ({
      code,
      label,
      slot: "p" as const,
      fixedTier: true,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko")),
};

const ALL_OPTIONS_MAP = new Map<string, CatalogOption>();
for (const list of Object.values(CATALOG_BY_SLOT)) {
  for (const item of list) {
    ALL_OPTIONS_MAP.set(`${item.slot}:${item.code}`, item);
  }
}

const SLOT_META: Record<
  SlotKey,
  { label: string; fixedTier?: boolean; optional?: boolean }
> = {
  w: { label: "주무기" },
  o: { label: "보조무기", optional: true },
  h: { label: "머리" },
  a: { label: "갑옷" },
  s: { label: "신발" },
  c: { label: "망토" },
  f: { label: "음식", fixedTier: true, optional: true },
  p: { label: "포션", fixedTier: true, optional: true },
};

const SLOT_ORDER: SlotKey[] = ["w", "o", "h", "a", "s", "c", "f", "p"];

// 3x3 Albion-style character equipment grid layout
const PAPERDOLL_GRID: Array<SlotKey | null> = [
  "f",
  "h",
  "c",
  "w",
  "a",
  "o",
  "p",
  "s",
  null,
];

const ENCHANT_COLORS = [
  "#aab9cc", // .0
  "#64e6ad", // .1
  "#77bfff", // .2
  "#d59bff", // .3
  "#ffd268", // .4
];

function resolveItemId(slot: SlotKey, state: EquippedSlotState): string {
  if (!state.code) return "";
  if (SLOT_META[slot].fixedTier || /^T\d+_/.test(state.code)) {
    return state.code;
  }
  return state.enchant > 0
    ? `T${state.tier}_${state.code}@${state.enchant}`
    : `T${state.tier}_${state.code}`;
}

function previewIconId(opt: CatalogOption): string {
  if (opt.fixedTier || /^T\d+_/.test(opt.code)) return opt.code;
  return `T6_${opt.code}`;
}

export function BuildBuilder({ initial }: { initial: BuildBuilderInitial }) {
  const [region, setRegion] = useState<AlbionRegion>(initial.region);
  const [title, setTitle] = useState(initial.title);
  const [note, setNote] = useState(initial.note);
  const [slots, setSlots] = useState<Record<SlotKey, EquippedSlotState>>(
    initial.slots,
  );

  // Active slot for Item Box + per-slot tier/enchant editing
  const [activeSlot, setActiveSlot] = useState<SlotKey>("w");
  const [subFilter, setSubFilter] = useState<string>("전체");
  const [search, setSearch] = useState("");
  const [dragging, setDragging] = useState<{
    slot: SlotKey;
    code: string;
  } | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<SlotKey | null>(null);

  const [prices, setPrices] = useState<Record<string, number>>({});
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [copied, setCopied] = useState(false);

  const isTwoHanded = slots.w.code.startsWith("2H_");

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
    for (const key of SLOT_ORDER) {
      if (key === "o" && isTwoHanded) continue;
      out[key] = resolveItemId(key, slots[key]);
    }
    return out;
  }, [slots, isTwoHanded]);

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

  // Sub-groups available for current activeSlot
  const subGroups = useMemo(() => {
    const list = CATALOG_BY_SLOT[activeSlot];
    const set = new Set<string>();
    for (const item of list) {
      if (item.subGroup) set.add(item.subGroup);
    }
    if (set.size === 0) return [];
    return ["전체", ...set];
  }, [activeSlot]);

  // Filtered items in the Item Box
  const paletteItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    // If user typed a search query, search across ALL slots if nothing matches activeSlot, or prioritize activeSlot
    const baseList = CATALOG_BY_SLOT[activeSlot];
    const inActive = baseList.filter((item) => {
      if (subFilter !== "전체" && item.subGroup !== subFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.subGroup?.toLowerCase().includes(q) ?? false)
      );
    });
    if (inActive.length > 0 || !q) return inActive;

    // Cross-slot fallback search so users can find any item even if they didn't switch tabs
    return SLOT_ORDER.flatMap((sk) => CATALOG_BY_SLOT[sk]).filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q),
    );
  }, [activeSlot, subFilter, search]);

  function equipItem(targetSlot: SlotKey, code: string) {
    setSlots((prev) => ({
      ...prev,
      [targetSlot]: {
        ...prev[targetSlot],
        code,
      },
    }));
    setActiveSlot(targetSlot);
  }

  function clearSlot(targetSlot: SlotKey) {
    setSlots((prev) => ({
      ...prev,
      [targetSlot]: {
        ...prev[targetSlot],
        code: "",
      },
    }));
  }

  function setSlotTier(targetSlot: SlotKey, tier: number) {
    setSlots((prev) => ({
      ...prev,
      [targetSlot]: { ...prev[targetSlot], tier },
    }));
  }

  function setSlotEnchant(targetSlot: SlotKey, enchant: number) {
    setSlots((prev) => ({
      ...prev,
      [targetSlot]: { ...prev[targetSlot], enchant },
    }));
  }

  function applyAllTierEnchant(tier: number, enchant: number) {
    setSlots((prev) => {
      const next = { ...prev };
      for (const k of SLOT_ORDER) {
        if (SLOT_META[k].fixedTier) continue;
        next[k] = { ...next[k], tier, enchant };
      }
      return next;
    });
  }

  async function handleCopyLink() {
    const params = new URLSearchParams({ region });
    if (title.trim()) params.set("title", title.trim());
    if (note.trim()) params.set("note", note.trim());
    for (const k of SLOT_ORDER) {
      if (k === "o" && isTwoHanded) continue;
      const fullId = resolvedIds[k];
      if (fullId) params.set(k, fullId);
    }
    const shareUrl = `${window.location.origin}/builder?${params.toString()}`;
    window.history.replaceState(null, "", `/builder?${params.toString()}`);
    await navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const activeState = slots[activeSlot];
  const activeOption = activeState.code
    ? ALL_OPTIONS_MAP.get(`${activeSlot}:${activeState.code}`)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="frontier battle-hero">
        <p className="text-xs tracking-[.22em] text-amberforge-400">
          ALBION · INTERACTIVE BUILD BUILDER
        </p>
        <h1 className="my-3 text-3xl font-extrabold text-slate-50">
          비주얼 빌드 빌더 · 세팅 공유
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
          오른쪽 아이템 박스에서 아이콘을 보고 검색하거나{" "}
          <strong className="text-amberforge-300">드래그 앤 드롭(또는 클릭)</strong>
          으로 장비창에 배치하세요. 머리 7.1 + 갑옷 8.0처럼{" "}
          <strong className="text-amberforge-300">부위별 티어·인챈트 믹스</strong>
          도 자유롭게 설정할 수 있습니다.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Character Paperdoll Board + Per-Slot Tier/Enchant Editor + Price */}
        <section className="space-y-5 lg:col-span-5">
          <div className="panel-surface space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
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
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "공유 링크 복사됨!" : "공유 링크 복사"}
              </button>
            </div>

            {/* 3x3 Visual Character Equipment Grid (Drag & Drop Targets) */}
            <div className="mx-auto grid max-w-[330px] grid-cols-3 gap-2.5">
              {PAPERDOLL_GRID.map((slotKey, idx) => {
                if (!slotKey) {
                  return <div key={`empty-${idx}`} />;
                }
                const disabled = slotKey === "o" && isTwoHanded;
                const st = slots[slotKey];
                const fullId = disabled ? "" : resolvedIds[slotKey];
                const opt = st.code
                  ? ALL_OPTIONS_MAP.get(`${slotKey}:${st.code}`)
                  : undefined;
                const isSelected = activeSlot === slotKey;
                const isDropValid =
                  dragging !== null && dragging.slot === slotKey && !disabled;
                const isDragOver = dragOverSlot === slotKey && isDropValid;
                const enchantColor = SLOT_META[slotKey].fixedTier
                  ? "#aab9cc"
                  : (ENCHANT_COLORS[st.enchant] ?? "#aab9cc");

                return (
                  <div
                    key={slotKey}
                    onClick={() => {
                      if (!disabled) {
                        setActiveSlot(slotKey);
                        setSubFilter("전체");
                      }
                    }}
                    onDragOver={(e) => {
                      if (isDropValid) {
                        e.preventDefault();
                        setDragOverSlot(slotKey);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverSlot === slotKey) setDragOverSlot(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverSlot(null);
                      const raw = e.dataTransfer.getData("application/json");
                      if (raw) {
                        try {
                          const parsed = JSON.parse(raw) as {
                            slot: SlotKey;
                            code: string;
                          };
                          if (parsed.slot === slotKey && !disabled) {
                            equipItem(slotKey, parsed.code);
                          }
                        } catch {
                          // ignore malformed drop
                        }
                      } else if (dragging && dragging.slot === slotKey && !disabled) {
                        equipItem(slotKey, dragging.code);
                      }
                      setDragging(null);
                    }}
                    style={{
                      borderColor: isDragOver
                        ? "#f59e0b"
                        : isSelected
                          ? "#f59e0b"
                          : isDropValid
                            ? "#64e6ad"
                            : enchantColor + "55",
                      background: fullId
                        ? `radial-gradient(ellipse at center, ${enchantColor}24, #14110e)`
                        : "#111013",
                    }}
                    className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 p-1.5 transition ${
                      disabled ? "cursor-not-allowed opacity-35" : "hover:brightness-110"
                    } ${isDragOver ? "scale-105 shadow-lg shadow-amberforge-500/20" : ""}`}
                    title={
                      disabled
                        ? "양손 무기 장착 중"
                        : opt
                          ? `${SLOT_META[slotKey].label}: ${opt.label}`
                          : `${SLOT_META[slotKey].label} 선택`
                    }
                  >
                    {!SLOT_META[slotKey].fixedTier && fullId && (
                      <span
                        style={{ color: enchantColor }}
                        className="absolute left-1.5 top-1 text-[10px] font-extrabold tabular-nums"
                      >
                        {st.tier}.{st.enchant}
                      </span>
                    )}
                    {fullId ? (
                      <Image
                        unoptimized
                        src={`https://render.albiononline.com/v1/item/${fullId}.png?size=96`}
                        alt={opt?.label ?? SLOT_META[slotKey].label}
                        width={62}
                        height={62}
                      />
                    ) : (
                      <Shield className="h-7 w-7 text-slate-700" />
                    )}
                    <span className="mt-0.5 max-w-full truncate text-[10px] font-semibold text-slate-300">
                      {disabled ? "양손" : SLOT_META[slotKey].label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Active Slot Per-Piece Tier & Enchant Controls */}
            <div className="space-y-3 rounded-xl border border-amberforge-500/35 bg-obsidian-950/90 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-amberforge-400">
                    선택된 슬롯 · {SLOT_META[activeSlot].label}
                  </p>
                  <p className="truncate text-sm font-bold text-slate-100">
                    {activeOption?.label ?? "장착된 아이템 없음"}
                  </p>
                </div>
                {activeState.code && (
                  <button
                    type="button"
                    onClick={() => clearSlot(activeSlot)}
                    className="inline-flex items-center gap-1 rounded-md border border-obsidian-700 bg-obsidian-900 px-2 py-1 text-[11px] text-slate-400 hover:border-crimson-500 hover:text-crimson-300"
                  >
                    <Trash2 size={12} />
                    해제
                  </button>
                )}
              </div>

              {!SLOT_META[activeSlot].fixedTier ? (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-400">
                      이 부위 티어
                    </span>
                    <div className="flex gap-1">
                      {[4, 5, 6, 7, 8].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setSlotTier(activeSlot, t)}
                          className={`flex-1 rounded border py-1 text-[11px] font-bold ${
                            activeState.tier === t
                              ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                              : "border-obsidian-700 bg-obsidian-900 text-slate-400"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-400">
                      이 부위 인챈트
                    </span>
                    <div className="flex gap-1">
                      {[0, 1, 2, 3, 4].map((en) => (
                        <button
                          key={en}
                          type="button"
                          onClick={() => setSlotEnchant(activeSlot, en)}
                          className={`flex-1 rounded border py-1 text-[11px] font-bold ${
                            activeState.enchant === en
                              ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                              : "border-obsidian-700 bg-obsidian-900 text-slate-400"
                          }`}
                        >
                          .{en}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  음식·포션은 아이템 자체에 티어가 포함되어 있습니다.
                </p>
              )}

              {/* Optional quick bulk apply */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-obsidian-800 pt-2.5 text-[11px]">
                <span className="text-slate-500">전체 일괄:</span>
                {[
                  [4, 1],
                  [6, 1],
                  [7, 1],
                  [8, 0],
                  [8, 3],
                ].map(([t, e]) => (
                  <button
                    key={`${t}.${e}`}
                    type="button"
                    onClick={() => applyAllTierEnchant(t, e)}
                    className="rounded border border-obsidian-700 bg-obsidian-900 px-2 py-0.5 text-slate-300 hover:border-amberforge-400 hover:text-amberforge-300"
                  >
                    T{t}.{e}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Breakdown & Total */}
            <div className="space-y-1.5 border-t border-obsidian-800 pt-3">
              {SLOT_ORDER.map((k) => {
                const fullId = resolvedIds[k];
                if (!fullId) return null;
                const opt = ALL_OPTIONS_MAP.get(`${k}:${slots[k].code}`);
                const price = prices[fullId];
                return (
                  <div
                    key={k}
                    onClick={() => setActiveSlot(k)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-xs hover:bg-obsidian-900"
                  >
                    <span className="truncate text-slate-300">
                      <span className="mr-1.5 text-[11px] text-slate-500">
                        {SLOT_META[k].label}
                      </span>
                      {!SLOT_META[k].fixedTier && (
                        <span className="mr-1 font-mono text-[11px] text-amberforge-400">
                          {slots[k].tier}.{slots[k].enchant}
                        </span>
                      )}
                      {opt?.label ?? fullId}
                    </span>
                    <span className="shrink-0 font-semibold text-amberforge-300 tabular-nums">
                      {price ? price.toLocaleString("ko-KR") : "—"}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-amberforge-500/30 bg-amberforge-500/10 p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amberforge-300">
                  <Coins className="h-4 w-4" />
                  믹스 세팅 예상 총 비용 (왕실 최저가)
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

            {/* Title & Note */}
            <div className="space-y-2.5 border-t border-obsidian-800 pt-3">
              <input
                type="text"
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="빌드 제목 (예: 길드 ZvZ 믹스 세팅)"
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
              />
              <textarea
                rows={2}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="스킬 / 운영 메모 (공유 링크에 함께 포함됩니다)"
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>
          </div>
        </section>

        {/* RIGHT: Visual Item Box (Search + Category Tabs + Draggable Icon Grid) */}
        <section className="panel-surface flex flex-col space-y-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-100">
                아이템 박스 · {SLOT_META[activeSlot].label}
              </h2>
              <p className="text-xs text-slate-400">
                아이콘을 클릭하거나 왼쪽 장비창으로 드래그해서 장착하세요.
              </p>
            </div>
            <span className="badge-slate tabular-nums">
              {paletteItems.length}개 항목
            </span>
          </div>

          {/* Slot Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {SLOT_ORDER.map((sk) => {
              const disabled = sk === "o" && isTwoHanded;
              return (
                <button
                  key={sk}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setActiveSlot(sk);
                    setSubFilter("전체");
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition disabled:opacity-35 ${
                    activeSlot === sk
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
                  }`}
                >
                  {SLOT_META[sk].label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="아이템 이름 또는 무기 계열 검색 (예: 도끼, 카빙, 로브, 스튜)"
              aria-label="아이템 박스 검색"
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
            />
          </div>

          {/* Sub-group filter pills (weapon lines or cloth/leather/plate) */}
          {subGroups.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {subGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSubFilter(g)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    subFilter === g
                      ? "bg-amberforge-500 text-obsidian-950"
                      : "bg-obsidian-900 text-slate-300 hover:text-slate-100"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          {/* Draggable Icon Grid */}
          <div className="grid max-h-[560px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
            {paletteItems.map((item) => {
              const equipped = slots[item.slot].code === item.code;
              return (
                <button
                  key={`${item.slot}:${item.code}`}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    setDragging({ slot: item.slot, code: item.code });
                    e.dataTransfer.setData(
                      "application/json",
                      JSON.stringify({ slot: item.slot, code: item.code }),
                    );
                    e.dataTransfer.effectAllowed = "copyMove";
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    setDragOverSlot(null);
                  }}
                  onClick={() => equipItem(item.slot, item.code)}
                  className={`group relative flex flex-col items-center rounded-xl border p-2 text-center transition ${
                    equipped
                      ? "border-amberforge-400 bg-amberforge-500/15"
                      : "border-obsidian-800 bg-obsidian-950/75 hover:border-amberforge-400/60 hover:bg-obsidian-900"
                  }`}
                  title={`${item.label} (클릭 또는 드래그하여 장착)`}
                >
                  <GripVertical className="absolute right-1 top-1 h-3 w-3 text-slate-600 opacity-0 transition group-hover:opacity-100" />
                  <Image
                    unoptimized
                    src={`https://render.albiononline.com/v1/item/${previewIconId(item)}.png?size=96`}
                    alt={item.label}
                    width={52}
                    height={52}
                    draggable={false}
                    className="pointer-events-none"
                  />
                  <span className="mt-1 line-clamp-2 text-[11px] font-semibold leading-tight text-slate-200">
                    {item.label}
                  </span>
                </button>
              );
            })}
            {paletteItems.length === 0 && (
              <p className="col-span-full py-12 text-center text-sm text-slate-400">
                검색 조건에 맞는 아이템이 없습니다.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
