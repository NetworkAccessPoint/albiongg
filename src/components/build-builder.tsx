"use client";

import { SetCost } from "./set-cost";
import { itemSearchText } from "@/lib/albion/item-search";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useRef } from "react";
import {
  Check,
  Copy,
  GripVertical,
  Search,
  Shield,
  Trash2,
} from "lucide-react";
import gearKo from "@/lib/albion/gear-ko.json";
import weaponsKo from "@/lib/albion/weapons-ko.json";

export type SlotKey = "w" | "o" | "h" | "a" | "s" | "c" | "f" | "p";

export interface EquippedSlotState {
  code: string; // base code without tier/enchant (or fixed-tier code for food/potion)
  tier: number; // 4..8
  enchant: number; // 0..4
}

export interface BuildBuilderInitial {
  title: string;
  note: string;
  region?: "asia"|"americas"|"europe";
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
  if (
    /QUARTERSTAFF|COMBATSTAFF|DOUBLEBLADED|IRONCLAD|TWINSCYTHE|ROCKSTAFF/.test(
      id,
    )
  )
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
    ([k]) => k.startsWith("SHOES_"),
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
  const [copied, setCopied] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const picker = useRef<HTMLDialogElement>(null);
  const [picking, setPicking] = useState(false);

  function chooseSlot(key: SlotKey, open = false) {
    setActiveSlot(key);
    setSubFilter("전체");
    setSearch("");
    if (open && window.matchMedia("(max-width: 1023px)").matches) {
      setPicking(true);
      picker.current?.showModal();
    }
  }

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
        itemSearchText(item.label).includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.subGroup?.toLowerCase().includes(q) ?? false)
      );
    });
    if (inActive.length > 0 || !q) return inActive;

    // Cross-slot fallback search so users can find any item even if they didn't switch tabs
    return SLOT_ORDER.flatMap((sk) => CATALOG_BY_SLOT[sk]).filter(
      (item) =>
        itemSearchText(item.label).includes(q) ||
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
    chooseSlot(targetSlot);
    picker.current?.close();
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

  function sharePath() {
    const params = new URLSearchParams();
    if(initial.region) params.set("region",initial.region);
    if (title.trim()) params.set("title", title.trim());
    if (note.trim()) params.set("note", note.trim());
    for (const k of SLOT_ORDER) {
      if (k === "o" && isTwoHanded) continue;
      const fullId = resolvedIds[k];
      params.set(k, fullId);
    }
    return "/builder?" + params;
  }

  async function handleCopyLink() {
    const shareUrl = window.location.origin + sharePath();
    window.history.replaceState(null, "", shareUrl);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShowLink(false);
    } catch {
      setCopied(false);
      setShowLink(true);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const activeState = slots[activeSlot];
  const activeOption = activeState.code
    ? ALL_OPTIONS_MAP.get(`${activeSlot}:${activeState.code}`)
    : undefined;

  const palette = (
    <section className="item-palette flex min-w-0 flex-col gap-3 lg:gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-100">
            장비 선택 · {SLOT_META[activeSlot].label}
          </h2>
          <p className="text-xs text-slate-400">
            현재 장비 · {activeOption?.label ?? (activeState.code || "없음")}
          </p>
        </div>
        <span className="badge-slate tabular-nums">
          {paletteItems.length}개 항목
        </span>
      </div>

      {/* Slot Tabs */}
      <div className="grid grid-cols-4 gap-1.5 lg:flex lg:flex-wrap">
        {SLOT_ORDER.map((sk) => {
          const disabled = sk === "o" && isTwoHanded;
          return (
            <button
              key={sk}
              type="button"
              disabled={disabled}
              aria-pressed={activeSlot === sk}
              onClick={() => chooseSlot(sk)}
              className={`min-h-10 rounded-lg border px-1 py-1.5 text-xs font-bold transition lg:px-3 disabled:opacity-35 ${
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
          placeholder="아이템·계열 검색"
          aria-label="아이템 박스 검색"
          className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
        />
      </div>

      {subGroups.length > 0 && (
        <select
          aria-label="장비 계열"
          className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 p-2 lg:hidden"
          value={subFilter}
          onChange={(e) => setSubFilter(e.target.value)}
        >
          {subGroups.map((g) => (
            <option key={g} value={g}>
              {g === "전체" ? "전체 계열" : g}
            </option>
          ))}
        </select>
      )}
      {/* Sub-group filter pills (weapon lines or cloth/leather/plate) */}
      {subGroups.length > 0 && (
        <div className="hidden flex-wrap gap-1.5 lg:flex">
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
      <div
        key={activeSlot + subFilter + search}
        className="grid max-h-[560px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5"
      >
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
              aria-label={item.label}
              aria-pressed={equipped}
              disabled={item.slot === "o" && isTwoHanded}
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
  );
  return (
    <div className="space-y-5">
      <section className="frontier build-banner">
        <h1>빌드 빌더</h1>
        <Link
          href="/builds"
          className="text-sm font-bold text-amberforge-300 hover:underline"
        >
          ← 빌드 추천
        </Link>
      </section>
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Character Paperdoll Board + Per-Slot Tier/Enchant Editor + Price */}
        <section className="min-w-0 space-y-5 lg:col-span-5">
          <div className="panel-surface space-y-4 p-3 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="break-all text-base font-extrabold text-slate-100">
                {title.trim() || "커스텀 장비 세팅"}
              </h2>
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "공유 링크 복사됨!" : "공유 링크 복사"}
              </button>
            </div>

            {showLink && (
              <label className="block text-xs text-amberforge-300">
                복사가 차단됐습니다. 주소를 선택해 직접 복사하세요.
                <input
                  aria-label="공유 주소"
                  readOnly
                  value={window.location.origin + sharePath()}
                  onFocus={(e) => e.target.select()}
                  className="mt-2 w-full rounded bg-obsidian-950 p-2 text-slate-100"
                />
              </label>
            )}
            <p className="text-xs text-slate-300 lg:hidden">
              장비 칸을 눌러 아이템을 교체하세요.
            </p>
            <p className="hidden text-xs text-slate-300 lg:block">
              오른쪽에서 아이템을 선택하거나 장비 칸으로 드래그하세요.
            </p>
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
                  <button
                    key={slotKey}
                    type="button"
                    aria-label={SLOT_META[slotKey].label + " 선택"}
                    aria-pressed={isSelected}
                    disabled={disabled}
                    onClick={() => chooseSlot(slotKey, true)}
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
                      } else if (
                        dragging &&
                        dragging.slot === slotKey &&
                        !disabled
                      ) {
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
                    className={`relative flex aspect-square min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 p-1.5 transition ${
                      disabled
                        ? "cursor-not-allowed opacity-35"
                        : "hover:brightness-110"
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
                        className="min-h-0 object-contain"
                        width={62}
                        height={62}
                      />
                    ) : (
                      <Shield className="h-7 w-7 text-slate-700" />
                    )}
                    <span className="mt-0.5 max-w-full truncate text-[10px] font-semibold text-slate-300">
                      {disabled ? "양손" : SLOT_META[slotKey].label}
                    </span>
                  </button>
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
                    {activeOption?.label ??
                      (activeState.code || "장착된 아이템 없음")}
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
                <div className="grid gap-3 text-xs sm:grid-cols-2">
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
                          className={`min-h-10 flex-1 rounded border py-1 text-xs font-bold ${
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
                          className={`min-h-10 flex-1 rounded border py-1 text-xs font-bold ${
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

            {/* Equipped Summary List */}
            <div className="space-y-1 border-t border-obsidian-800 pt-3">
              {SLOT_ORDER.map((k) => {
                const fullId = resolvedIds[k];
                if (!fullId) return null;
                const opt = ALL_OPTIONS_MAP.get(`${k}:${slots[k].code}`);
                return (
                  <button
                    type="button"
                    key={k}
                    onClick={() => chooseSlot(k, true)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-xs hover:bg-obsidian-900"
                  >
                    <span className="text-[11px] text-slate-500">
                      {SLOT_META[k].label}
                    </span>
                    <span className="truncate font-semibold text-slate-200">
                      {!SLOT_META[k].fixedTier && (
                        <span className="mr-1.5 font-mono text-[11px] text-amberforge-400">
                          T{slots[k].tier}.{slots[k].enchant}
                        </span>
                      )}
                      {opt?.label ?? fullId}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Title & Note */}
            <div className="space-y-2.5 border-t border-obsidian-800 pt-3">
              <input
                type="text"
                maxLength={60}
                aria-label="빌드 제목"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="빌드 제목 (예: 길드 ZvZ 믹스 세팅)"
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
              />
              <textarea
                rows={2}
                maxLength={300}
                aria-label="운영 메모"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="스킬 / 운영 메모 (공유 링크에 함께 포함됩니다)"
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>
          </div>
          <SetCost ids={resolvedIds} initialRegion={initial.region??"asia"}/>
        </section>

        <div className="panel-surface hidden min-w-0 p-5 lg:col-span-7 lg:block">
          {!picking && palette}
        </div>
        <dialog
          ref={picker}
          aria-label="장비 선택"
          onClose={() => setPicking(false)}
          className="panel-surface m-auto max-h-[90dvh] w-[min(95%,38rem)] overflow-y-auto p-3 text-slate-100 backdrop:bg-black/80"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs text-slate-300">
              아이템을 선택하면 바로 장착됩니다.
            </span>
            <button
              type="button"
              className="min-h-11 px-3 text-sm text-amberforge-300"
              onClick={() => picker.current?.close()}
            >
              닫기
            </button>
          </div>
          {picking && palette}
        </dialog>
      </div>
    </div>
  );
}
