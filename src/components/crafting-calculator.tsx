"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Coins,
  Flame,
  Hammer,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import type { AlbionRegion } from "@/lib/albion/types";

type CraftCategory = "all" | "weapon" | "armor" | "head" | "shoes" | "offhand" | "bag";
type MatCode = "PLANKS" | "METALBAR" | "LEATHER" | "CLOTH";

interface CraftMaterialSpec {
  code: MatCode;
  name: string;
  qty: number;
}

interface CraftRecipe {
  id: string;
  name: string;
  category: Exclude<CraftCategory, "all">;
  bonusCity: string;
  hasArtifact: boolean;
  materials: CraftMaterialSpec[];
  journalType: string;
}

const MAT_NAMES: Record<MatCode, string> = {
  PLANKS: "판자",
  METALBAR: "금속 주괴",
  LEATHER: "가죽",
  CLOTH: "천",
};

const CRAFT_RECIPES: CraftRecipe[] = [
  // 무기
  {
    id: "MAIN_AXE",
    name: "배틀액스",
    category: "weapon",
    bonusCity: "마트록",
    hasArtifact: false,
    materials: [
      { code: "PLANKS", name: "판자", qty: 8 },
      { code: "METALBAR", name: "금속 주괴", qty: 16 },
    ],
    journalType: "대장장이 일지",
  },
  {
    id: "2H_DUALAXE_KEEPER",
    name: "베어 포",
    category: "weapon",
    bonusCity: "마트록",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 12 },
      { code: "METALBAR", name: "금속 주괴", qty: 20 },
    ],
    journalType: "대장장이 일지",
  },
  {
    id: "2H_AXE_AVALON",
    name: "렐름브레이커",
    category: "weapon",
    bonusCity: "마트록",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 12 },
      { code: "METALBAR", name: "금속 주괴", qty: 20 },
    ],
    journalType: "대장장이 일지",
  },
  {
    id: "2H_CLEAVER_HELL",
    name: "카빙 소드",
    category: "weapon",
    bonusCity: "림허스트",
    hasArtifact: true,
    materials: [
      { code: "LEATHER", name: "가죽", qty: 12 },
      { code: "METALBAR", name: "금속 주괴", qty: 20 },
    ],
    journalType: "대장장이 일지",
  },
  {
    id: "2H_DUALSWORD",
    name: "듀얼 소드",
    category: "weapon",
    bonusCity: "림허스트",
    hasArtifact: false,
    materials: [
      { code: "LEATHER", name: "가죽", qty: 12 },
      { code: "METALBAR", name: "금속 주괴", qty: 20 },
    ],
    journalType: "대장장이 일지",
  },
  {
    id: "2H_DUALSICKLE_UNDEAD",
    name: "데스기버",
    category: "weapon",
    bonusCity: "브리지워치",
    hasArtifact: true,
    materials: [
      { code: "LEATHER", name: "가죽", qty: 12 },
      { code: "METALBAR", name: "금속 주괴", qty: 20 },
    ],
    journalType: "사냥꾼 일지",
  },
  {
    id: "MAIN_RAPIER_MORGANA",
    name: "블러드레터",
    category: "weapon",
    bonusCity: "브리지워치",
    hasArtifact: true,
    materials: [
      { code: "LEATHER", name: "가죽", qty: 8 },
      { code: "METALBAR", name: "금속 주괴", qty: 16 },
    ],
    journalType: "사냥꾼 일지",
  },
  {
    id: "MAIN_FIRESTAFF",
    name: "파이어 스태프",
    category: "weapon",
    bonusCity: "림허스트",
    hasArtifact: false,
    materials: [
      { code: "PLANKS", name: "판자", qty: 16 },
      { code: "METALBAR", name: "금속 주괴", qty: 8 },
    ],
    journalType: "마법사 일지",
  },
  {
    id: "2H_INFERNOSTAFF_MORGANA",
    name: "블레이징 스태프",
    category: "weapon",
    bonusCity: "림허스트",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 20 },
      { code: "METALBAR", name: "금속 주괴", qty: 12 },
    ],
    journalType: "마법사 일지",
  },
  {
    id: "MAIN_CURSEDSTAFF_AVALON",
    name: "섀도우콜러",
    category: "weapon",
    bonusCity: "브리지워치",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 16 },
      { code: "METALBAR", name: "금속 주괴", qty: 8 },
    ],
    journalType: "마법사 일지",
  },
  {
    id: "MAIN_HOLYSTAFF_AVALON",
    name: "할로우폴",
    category: "weapon",
    bonusCity: "포트 스털링",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 16 },
      { code: "CLOTH", name: "천", qty: 8 },
    ],
    journalType: "마법사 일지",
  },
  {
    id: "MAIN_NATURESTAFF_KEEPER",
    name: "드루이드 스태프",
    category: "weapon",
    bonusCity: "테트포드",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 16 },
      { code: "CLOTH", name: "천", qty: 8 },
    ],
    journalType: "사냥꾼 일지",
  },
  {
    id: "2H_SHAPESHIFTER_MORGANA",
    name: "블러드문 스태프",
    category: "weapon",
    bonusCity: "브레실리엔",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 20 },
      { code: "LEATHER", name: "가죽", qty: 12 },
    ],
    journalType: "사냥꾼 일지",
  },
  {
    id: "2H_ICECRYSTAL_UNDEAD",
    name: "퍼마프로스트 프리즘",
    category: "weapon",
    bonusCity: "마트록",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 20 },
      { code: "METALBAR", name: "금속 주괴", qty: 12 },
    ],
    journalType: "마법사 일지",
  },
  // 갑옷
  {
    id: "ARMOR_LEATHER_SET1",
    name: "용병 재킷",
    category: "armor",
    bonusCity: "테트포드",
    hasArtifact: false,
    materials: [{ code: "LEATHER", name: "가죽", qty: 16 }],
    journalType: "사냥꾼 일지",
  },
  {
    id: "ARMOR_LEATHER_SET3",
    name: "암살자 재킷",
    category: "armor",
    bonusCity: "테트포드",
    hasArtifact: false,
    materials: [{ code: "LEATHER", name: "가죽", qty: 16 }],
    journalType: "사냥꾼 일지",
  },
  {
    id: "ARMOR_LEATHER_HELL",
    name: "지옥불 재킷",
    category: "armor",
    bonusCity: "테트포드",
    hasArtifact: true,
    materials: [{ code: "LEATHER", name: "가죽", qty: 16 }],
    journalType: "사냥꾼 일지",
  },
  {
    id: "ARMOR_LEATHER_FEY",
    name: "미스트워커 재킷",
    category: "armor",
    bonusCity: "테트포드",
    hasArtifact: true,
    materials: [{ code: "LEATHER", name: "가죽", qty: 16 }],
    journalType: "사냥꾼 일지",
  },
  {
    id: "ARMOR_CLOTH_SET2",
    name: "성직자 로브",
    category: "armor",
    bonusCity: "림허스트",
    hasArtifact: false,
    materials: [{ code: "CLOTH", name: "천", qty: 16 }],
    journalType: "마법사 일지",
  },
  {
    id: "ARMOR_PLATE_SET3",
    name: "가디언 아머",
    category: "armor",
    bonusCity: "브리지워치",
    hasArtifact: false,
    materials: [{ code: "METALBAR", name: "금속 주괴", qty: 16 }],
    journalType: "대장장이 일지",
  },
  // 머리
  {
    id: "HEAD_LEATHER_SET2",
    name: "헌터 후드",
    category: "head",
    bonusCity: "마트록",
    hasArtifact: false,
    materials: [{ code: "LEATHER", name: "가죽", qty: 8 }],
    journalType: "사냥꾼 일지",
  },
  {
    id: "HEAD_CLOTH_HELL",
    name: "악령 두건",
    category: "head",
    bonusCity: "포트 스털링",
    hasArtifact: true,
    materials: [{ code: "CLOTH", name: "천", qty: 8 }],
    journalType: "마법사 일지",
  },
  {
    id: "HEAD_PLATE_SET2",
    name: "기사 헬멧",
    category: "head",
    bonusCity: "포트 스털링",
    hasArtifact: false,
    materials: [{ code: "METALBAR", name: "금속 주괴", qty: 8 }],
    journalType: "대장장이 일지",
  },
  // 신발
  {
    id: "SHOES_PLATE_SET1",
    name: "병사 부츠",
    category: "shoes",
    bonusCity: "브리지워치",
    hasArtifact: false,
    materials: [{ code: "METALBAR", name: "금속 주괴", qty: 8 }],
    journalType: "대장장이 일지",
  },
  {
    id: "SHOES_CLOTH_SET2",
    name: "성직자 샌들",
    category: "shoes",
    bonusCity: "브리지워치",
    hasArtifact: false,
    materials: [{ code: "CLOTH", name: "천", qty: 8 }],
    journalType: "마법사 일지",
  },
  {
    id: "SHOES_LEATHER_AVALON",
    name: "끈기의 신발",
    category: "shoes",
    bonusCity: "마트록",
    hasArtifact: true,
    materials: [{ code: "LEATHER", name: "가죽", qty: 8 }],
    journalType: "사냥꾼 일지",
  },
  // 보조무기 & 가방
  {
    id: "OFF_TORCH",
    name: "횃불",
    category: "offhand",
    bonusCity: "테트포드",
    hasArtifact: false,
    materials: [
      { code: "PLANKS", name: "판자", qty: 4 },
      { code: "CLOTH", name: "천", qty: 4 },
    ],
    journalType: "사냥꾼 일지",
  },
  {
    id: "OFF_HORN_KEEPER",
    name: "미스트콜러",
    category: "offhand",
    bonusCity: "테트포드",
    hasArtifact: true,
    materials: [
      { code: "PLANKS", name: "판자", qty: 4 },
      { code: "CLOTH", name: "천", qty: 4 },
    ],
    journalType: "사냥꾼 일지",
  },
  {
    id: "BAG",
    name: "가방",
    category: "bag",
    bonusCity: "브레실리엔",
    hasArtifact: false,
    materials: [
      { code: "CLOTH", name: "천", qty: 8 },
      { code: "LEATHER", name: "가죽", qty: 8 },
    ],
    journalType: "도구 제작자 일지",
  },
  {
    id: "BAG_INSIGHT",
    name: "통찰력의 가방",
    category: "bag",
    bonusCity: "브레실리엔",
    hasArtifact: true,
    materials: [
      { code: "CLOTH", name: "천", qty: 8 },
      { code: "LEATHER", name: "가죽", qty: 8 },
    ],
    journalType: "도구 제작자 일지",
  },
];

const CATEGORY_TABS: Array<{ id: CraftCategory; label: string }> = [
  { id: "all", label: "전체" },
  { id: "weapon", label: "무기" },
  { id: "armor", label: "갑옷" },
  { id: "head", label: "머리" },
  { id: "shoes", label: "신발" },
  { id: "offhand", label: "보조" },
  { id: "bag", label: "가방" },
];

// Approximate base focus per item craft (scales by tier + enchant)
const BASE_CRAFT_FOCUS: Record<number, number> = {
  4: 260,
  5: 455,
  6: 796,
  7: 1393,
  8: 2438,
};

function makeMatItemId(tier: number, code: MatCode, enchant: number): string {
  if (enchant <= 0) return `T${tier}_${code}`;
  return `T${tier}_${code}_LEVEL${enchant}@${enchant}`;
}

function makeOutputItemId(tier: number, id: string, enchant: number): string {
  return enchant > 0 ? `T${tier}_${id}@${enchant}` : `T${tier}_${id}`;
}

function formatNum(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

export function CraftingCalculator({
  region,
  onCompareCityPrice,
}: {
  region: AlbionRegion;
  onCompareCityPrice: (itemId: string) => void;
}) {
  // ① 제작 아이템 선택
  const [category, setCategory] = useState<CraftCategory>("all");
  const [search, setSearch] = useState("");
  const [recipeId, setRecipeId] = useState("MAIN_AXE");
  const [tier, setTier] = useState(6);
  const [enchant, setEnchant] = useState(1);
  const [initialQty, setInitialQty] = useState(20);

  // ② 재료 단가 (정제재료별 단가 + 아티팩트 단가)
  const [matPrices, setMatPrices] = useState<Record<MatCode, number>>({
    PLANKS: 1800,
    METALBAR: 2100,
    LEATHER: 2000,
    CLOTH: 1700,
  });
  const [artifactPrice, setArtifactPrice] = useState(0);

  // ③ 제작소 & 일지 설정
  const [stationFeePer100, setStationFeePer100] = useState(1000);
  const [useJournal, setUseJournal] = useState(false);
  const [emptyJournalPrice, setEmptyJournalPrice] = useState(6500);
  const [fullJournalPrice, setFullJournalPrice] = useState(21000);
  const [journalsPerCraft, setJournalsPerCraft] = useState(0.5);

  // ④ 판매 설정
  const [sellUnitPrice, setSellUnitPrice] = useState(65000);
  const [saleMode, setSaleMode] = useState<"order" | "instant">("order");
  const [premium, setPremium] = useState(true);

  // 계산 설정 (집중 / 숙련도 / 보너스 / 반환율)
  const [cityMode, setCityMode] = useState<"bonus" | "normal" | "custom">(
    "bonus",
  );
  const [useFocus, setUseFocus] = useState(false);
  const [reCraftReturned, setReCraftReturned] = useState(true);
  const [availableFocus, setAvailableFocus] = useState(30000);
  const [autoSpec, setAutoSpec] = useState(true);
  const [specLevel, setSpecLevel] = useState(100);
  const [otherSpecSum, setOtherSpecSum] = useState(200);
  const [manualFocusCost, setManualFocusCost] = useState(400);
  const [dailyBonusPct, setDailyBonusPct] = useState(0);
  const [customNoFocusRrr, setCustomNoFocusRrr] = useState("");
  const [customFocusRrr, setCustomFocusRrr] = useState("");

  // AODP 시세 자동 불러오기
  const [fetching, setFetching] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const recipe =
    CRAFT_RECIPES.find((r) => r.id === recipeId) ?? CRAFT_RECIPES[0];

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CRAFT_RECIPES.filter((r) => {
      if (category !== "all" && r.category !== category) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.bonusCity.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const outputItemId = makeOutputItemId(tier, recipe.id, enchant);

  // Focus cost with FCE
  const totalMatCount = recipe.materials.reduce((s, m) => s + m.qty, 0);
  const sizeScale = totalMatCount / 24;
  const baseFocus = Math.round(
    (BASE_CRAFT_FOCUS[tier] ?? 796) * Math.pow(1.45, enchant) * sizeScale,
  );
  const totalFce = specLevel * 280 + otherSpecSum * 30;
  const appliedFocusCost = autoSpec
    ? Math.max(10, Math.round(baseFocus / Math.pow(2, totalFce / 10000)))
    : Math.max(1, manualFocusCost);

  // RRR (Crafting bonus city: +33% prod bonus -> 24.8% / w/ focus +92% -> 47.9%; Normal city: +18% -> 15.2% / w/ focus +77% -> 43.5%)
  const baseProdBonus = cityMode === "bonus" ? 33 : 18;
  const autoNoFocusRrr =
    Math.round(
      (1 - 1 / (1 + (baseProdBonus + dailyBonusPct) / 100)) * 1000,
    ) / 10;
  const autoFocusRrr =
    Math.round(
      (1 - 1 / (1 + (baseProdBonus + 59 + dailyBonusPct) / 100)) * 1000,
    ) / 10;

  const noFocusRrr =
    cityMode === "custom" && customNoFocusRrr.trim() !== ""
      ? Math.min(85, Math.max(0, Number(customNoFocusRrr) || 0))
      : autoNoFocusRrr;
  const focusRrr =
    cityMode === "custom" && customFocusRrr.trim() !== ""
      ? Math.min(85, Math.max(0, Number(customFocusRrr) || 0))
      : autoFocusRrr;

  // Iterative crafting calculation
  const calc = useMemo(() => {
    const init = Math.max(1, Math.floor(initialQty));
    const rFocus = focusRrr / 100;
    const rNoFocus = noFocusRrr / 100;

    let remFocus = useFocus ? Math.max(0, availableFocus) : 0;
    let focusedCrafts = 0;
    let unfocusedCrafts = 0;
    let extraCrafts = 0;

    let wave = init;
    let iter = 0;
    while (wave >= 1 && iter < 25) {
      const maxFocus = useFocus ? Math.floor(remFocus / appliedFocusCost) : 0;
      const f = Math.min(wave, maxFocus);
      const u = wave - f;
      focusedCrafts += f;
      unfocusedCrafts += u;
      if (iter > 0) extraCrafts += wave;
      remFocus -= f * appliedFocusCost;

      if (!reCraftReturned) break;
      const returned = Math.floor(f * rFocus + u * rNoFocus);
      if (returned < 1) break;
      wave = returned;
      iter++;
    }

    const totalOutput = focusedCrafts + unfocusedCrafts;
    const usedFocus = (useFocus ? Math.max(0, availableFocus) : 0) - remFocus;
    const blendedRrr =
      totalOutput > 0
        ? (focusedCrafts * focusRrr + unfocusedCrafts * noFocusRrr) /
          totalOutput
        : noFocusRrr;

    // Initial base material cost (paid once; returned mats fuel extra crafts)
    const matCostPerInitial = recipe.materials.reduce(
      (sum, m) => sum + m.qty * (matPrices[m.code] ?? 0),
      0,
    );
    const totalMaterialCost = init * matCostPerInitial;

    // Artifact is NEVER returned by RRR -> paid per EVERY output craft!
    const totalArtifactCost = recipe.hasArtifact
      ? totalOutput * artifactPrice
      : 0;

    // Station fee
    const nutritionPerCraft =
      totalMatCount * Math.pow(2, tier - 4) * Math.pow(1.6, enchant) * 0.9;
    const feePerCraft = (nutritionPerCraft / 100) * stationFeePer100;
    const totalStationFee = Math.round(feePerCraft * totalOutput);

    // Journal profit (optional)
    const journalNetPerCraft = useJournal
      ? Math.max(0, fullJournalPrice - emptyJournalPrice) * journalsPerCraft
      : 0;
    const totalJournalProfit = Math.round(journalNetPerCraft * totalOutput);

    // Sales revenue
    const taxRate =
      saleMode === "instant"
        ? premium
          ? 0.04
          : 0.08
        : premium
          ? 0.065
          : 0.105;
    const netRevenue = Math.round(totalOutput * sellUnitPrice * (1 - taxRate));

    const totalInvestment =
      totalMaterialCost + totalArtifactCost + totalStationFee;
    const netProfit = netRevenue + totalJournalProfit - totalInvestment;
    const roi = totalInvestment > 0 ? (netProfit / totalInvestment) * 100 : 0;
    const silverPerFocus = usedFocus > 0 ? netProfit / usedFocus : null;

    return {
      totalOutput,
      focusedCrafts,
      unfocusedCrafts,
      extraCrafts,
      usedFocus,
      remFocus,
      blendedRrr,
      totalMaterialCost,
      totalArtifactCost,
      feePerCraft,
      totalStationFee,
      totalJournalProfit,
      taxRate,
      netRevenue,
      totalInvestment,
      netProfit,
      roi,
      silverPerFocus,
    };
  }, [
    initialQty,
    focusRrr,
    noFocusRrr,
    useFocus,
    availableFocus,
    appliedFocusCost,
    reCraftReturned,
    recipe,
    matPrices,
    artifactPrice,
    totalMatCount,
    tier,
    enchant,
    stationFeePer100,
    useJournal,
    fullJournalPrice,
    emptyJournalPrice,
    journalsPerCraft,
    saleMode,
    premium,
    sellUnitPrice,
  ]);

  async function handleFetchLivePrices() {
    setFetching(true);
    setNotice(null);
    try {
      const matIds = recipe.materials.map((m) =>
        makeMatItemId(tier, m.code, enchant),
      );
      const ids = [...matIds, outputItemId];
      const res = await fetch(
        `/api/market/prices?region=${region}&items=${encodeURIComponent(ids.join(","))}`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: Record<string, number>;
      };
      if (!res.ok || !json.ok || !json.data) {
        setNotice("AODP 시세를 불러오지 못했습니다. 직접 입력해 주세요.");
        return;
      }
      let filled = 0;
      const nextMats = { ...matPrices };
      for (const m of recipe.materials) {
        const id = makeMatItemId(tier, m.code, enchant);
        if (json.data[id]) {
          nextMats[m.code] = json.data[id];
          filled++;
        }
      }
      setMatPrices(nextMats);
      if (json.data[outputItemId]) {
        setSellUnitPrice(json.data[outputItemId]);
        filled++;
      }
      setNotice(
        filled > 0
          ? `AODP 실시간 최저가 ${filled}/${ids.length}개 항목 자동 반영됨${recipe.hasArtifact ? " (아티팩트 단가는 직접 입력)" : ""}`
          : "해당 티어/인챈트 시세 데이터가 없어 직접 입력이 필요합니다.",
      );
    } catch {
      setNotice("네트워크 오류로 시세를 불러오지 못했습니다.");
    } finally {
      setFetching(false);
    }
  }

  const focusPct =
    availableFocus > 0
      ? Math.min(100, (calc.usedFocus / availableFocus) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-obsidian-700 bg-obsidian-950/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <Sparkles className="h-4 w-4 text-amberforge-400" />
          <span>
            제작할 장비·티어·인챈트를 고른 뒤{" "}
            <strong className="text-amberforge-300">실시간 시세 채우기</strong>로
            재료비와 판매가를 자동 불러오세요.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleFetchLivePrices}
            disabled={fetching}
            className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${fetching ? "animate-spin" : ""}`}
            />
            {fetching ? "시세 불러오는 중..." : "실시간 시세 채우기"}
          </button>
          <button
            type="button"
            onClick={() => {
              setInitialQty(20);
              setArtifactPrice(0);
              setDailyBonusPct(0);
              setUseFocus(false);
              setUseJournal(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-xs text-slate-300 hover:border-slate-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            초기화
          </button>
        </div>
      </div>

      {notice && (
        <p className="rounded-lg border border-amberforge-500/30 bg-amberforge-500/10 px-3.5 py-2 text-xs text-amberforge-300">
          {notice}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN */}
        <div className="space-y-5 lg:col-span-7">
          {/* ① 제작 아이템 선택 */}
          <section className="panel-surface space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
                <Hammer className="h-4 w-4 text-amberforge-400" />
                ① 제작 아이템 선택
              </h2>
              <span className="badge-amber">
                보너스 도시: {recipe.bonusCity}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_TABS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      category === c.id
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="relative ml-auto min-w-[160px] flex-1 sm:max-w-[220px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="장비명 또는 도시 검색"
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-1.5 pl-8 pr-2.5 text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Recipe Chips */}
            <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-obsidian-800 bg-obsidian-950/60 p-2.5">
              {filteredRecipes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRecipeId(r.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                    recipeId === r.id
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-800 bg-obsidian-900 text-slate-300 hover:border-obsidian-600"
                  }`}
                >
                  {r.name}
                  {r.hasArtifact && (
                    <span className="ml-1 text-[10px] text-amberforge-400">
                      ★
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Tier, Enchant, Qty */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <p className="text-xs text-slate-400">티어</p>
                <div className="flex flex-wrap gap-1">
                  {[4, 5, 6, 7, 8].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTier(t)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-bold ${
                        tier === t
                          ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                          : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                      }`}
                    >
                      T{t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs text-slate-400">인챈트</p>
                <div className="flex flex-wrap gap-1">
                  {[0, 1, 2, 3, 4].map((en) => (
                    <button
                      key={en}
                      type="button"
                      onClick={() => setEnchant(en)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-bold ${
                        enchant === en
                          ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                          : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                      }`}
                    >
                      .{en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs text-slate-400">최초 제작 수량</p>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={initialQty}
                    onChange={(e) =>
                      setInitialQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-20 rounded-md border border-obsidian-700 bg-obsidian-950 px-2.5 py-1 text-sm font-bold text-slate-100 tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setInitialQty((q) => q + 10)}
                    className="rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-xs text-slate-300 hover:border-amberforge-400"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() => setInitialQty((q) => q + 50)}
                    className="rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-xs text-slate-300 hover:border-amberforge-400"
                  >
                    +50
                  </button>
                </div>
              </div>
            </div>

            {/* Selected Item Preview */}
            <div className="flex items-center gap-3.5 rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-3.5">
              <Image
                unoptimized
                src={`https://render.albiononline.com/v1/item/${outputItemId}.png?size=96`}
                alt={recipe.name}
                width={48}
                height={48}
                className="rounded-lg border border-obsidian-700 bg-obsidian-900"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-slate-50">
                  T{tier}.{enchant} {recipe.name}
                </p>
                <p className="text-xs text-slate-400">
                  {recipe.materials
                    .map((m) => `T${tier}.${enchant} ${m.name} ×${m.qty}`)
                    .join(" + ")}
                  {recipe.hasArtifact ? " + 아티팩트 ×1" : ""}
                </p>
              </div>
              <span className="hidden rounded-md bg-amberforge-500/15 px-2.5 py-1 text-[11px] font-bold text-amberforge-300 sm:inline">
                {recipe.bonusCity} 보너스
              </span>
            </div>
          </section>

          {/* ② 제작 재료 */}
          <section className="panel-surface space-y-3 p-5">
            <h2 className="text-sm font-extrabold text-slate-100">
              ② 제작 재료
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-obsidian-700 text-slate-400">
                    <th className="py-2 pr-3">재료</th>
                    <th className="py-2 pr-3 text-right">개당</th>
                    <th className="py-2 pr-3 text-right">최초 필요량</th>
                    <th className="py-2 pr-3 text-right">구매 단가</th>
                    <th className="py-2 text-right">비용</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-obsidian-800">
                  {recipe.materials.map((m) => {
                    const matId = makeMatItemId(tier, m.code, enchant);
                    const totalQty = initialQty * m.qty;
                    const price = matPrices[m.code] ?? 0;
                    return (
                      <tr key={m.code}>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <Image
                              unoptimized
                              src={`https://render.albiononline.com/v1/item/${matId}.png?size=64`}
                              alt={MAT_NAMES[m.code]}
                              width={32}
                              height={32}
                              className="rounded border border-obsidian-700 bg-obsidian-900"
                            />
                            <span className="font-semibold text-slate-100">
                              T{tier}.{enchant} {m.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-right tabular-nums text-slate-300">
                          {m.qty}
                        </td>
                        <td className="py-3 pr-3 text-right tabular-nums text-slate-200">
                          {formatNum(totalQty)}
                        </td>
                        <td className="py-3 pr-3 text-right">
                          <input
                            type="number"
                            min={0}
                            value={price}
                            onChange={(e) =>
                              setMatPrices((prev) => ({
                                ...prev,
                                [m.code]: Math.max(
                                  0,
                                  Number(e.target.value) || 0,
                                ),
                              }))
                            }
                            className="w-24 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right text-xs text-slate-100 tabular-nums"
                          />
                        </td>
                        <td className="py-3 text-right font-bold text-slate-100 tabular-nums">
                          {formatNum(totalQty * price)}
                        </td>
                      </tr>
                    );
                  })}
                  {recipe.hasArtifact && (
                    <tr>
                      <td className="py-3 pr-3 font-semibold text-amberforge-300">
                        ★ 아티팩트 (반환 제외 · 총 생산량 기준)
                      </td>
                      <td className="py-3 pr-3 text-right text-slate-300">1</td>
                      <td className="py-3 pr-3 text-right tabular-nums text-amberforge-300">
                        {formatNum(calc.totalOutput)}
                      </td>
                      <td className="py-3 pr-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={artifactPrice}
                          onChange={(e) =>
                            setArtifactPrice(
                              Math.max(0, Number(e.target.value) || 0),
                            )
                          }
                          className="w-24 rounded-md border border-amberforge-500/40 bg-obsidian-950 px-2 py-1 text-right text-xs text-slate-100 tabular-nums"
                        />
                      </td>
                      <td className="py-3 text-right font-bold text-amberforge-300 tabular-nums">
                        {formatNum(calc.totalArtifactCost)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* ③ 제작소 & 일지 + ④ 판매 설정 */}
          <div className="grid gap-5 sm:grid-cols-2">
            <section className="panel-surface space-y-3 p-5">
              <h2 className="text-sm font-extrabold text-slate-100">
                ③ 제작소 · 일지 설정
              </h2>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">100당 제작소 사용료</span>
                <input
                  type="number"
                  min={0}
                  value={stationFeePer100}
                  onChange={(e) =>
                    setStationFeePer100(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100 tabular-nums"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={useJournal}
                  onChange={(e) => setUseJournal(e.target.checked)}
                  className="accent-amberforge-500"
                />
                <BookOpen className="h-3.5 w-3.5 text-amberforge-400" />
                {recipe.journalType} 수익 포함
              </label>

              {useJournal && (
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-obsidian-800 bg-obsidian-950/70 p-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">빈 일지가</span>
                    <input
                      type="number"
                      min={0}
                      value={emptyJournalPrice}
                      onChange={(e) =>
                        setEmptyJournalPrice(
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="w-full rounded border border-obsidian-700 bg-obsidian-900 px-2 py-1 text-slate-100 tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">꽉 찬 일지가</span>
                    <input
                      type="number"
                      min={0}
                      value={fullJournalPrice}
                      onChange={(e) =>
                        setFullJournalPrice(
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="w-full rounded border border-obsidian-700 bg-obsidian-900 px-2 py-1 text-slate-100 tabular-nums"
                    />
                  </label>
                  <label className="col-span-2 space-y-1">
                    <span className="text-[11px] text-slate-400">
                      1개 제작당 채워지는 일지 비율 (예: 0.5권)
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      value={journalsPerCraft}
                      onChange={(e) =>
                        setJournalsPerCraft(
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="w-full rounded border border-obsidian-700 bg-obsidian-900 px-2 py-1 text-slate-100 tabular-nums"
                    />
                  </label>
                </div>
              )}
            </section>

            <section className="panel-surface space-y-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-100">
                  ④ 판매 설정
                </h2>
                <button
                  type="button"
                  onClick={() => onCompareCityPrice(outputItemId)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amberforge-400 hover:underline"
                >
                  암시장·도시별 시세 <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">완제품 개당 판매가</span>
                <input
                  type="number"
                  min={0}
                  value={sellUnitPrice}
                  onChange={(e) =>
                    setSellUnitPrice(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm font-bold text-slate-100 tabular-nums"
                />
              </label>

              <div className="grid grid-cols-2 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSaleMode("order")}
                  className={`rounded-lg border px-2.5 py-2 font-semibold ${
                    saleMode === "order"
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                  }`}
                >
                  판매 주문 ({premium ? "6.5%" : "10.5%"})
                </button>
                <button
                  type="button"
                  onClick={() => setSaleMode("instant")}
                  className={`rounded-lg border px-2.5 py-2 font-semibold ${
                    saleMode === "instant"
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                  }`}
                >
                  즉시 판매 ({premium ? "4.0%" : "8.0%"})
                </button>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={premium}
                  onChange={(e) => setPremium(e.target.checked)}
                  className="accent-amberforge-500"
                />
                프리미엄 적용 (세금 4% vs 8%)
              </label>
            </section>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5 lg:col-span-5">
          {/* 계산 설정 */}
          <section className="panel-surface space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Flame className="h-4 w-4 text-amberforge-400" />
              계산 설정 (도시 보너스 · 집중 · 반환율)
            </h2>

            <div className="grid grid-cols-3 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setCityMode("bonus")}
                className={`rounded-lg border px-2 py-2 font-semibold ${
                  cityMode === "bonus"
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                }`}
              >
                보너스 도시 (24.8%)
              </button>
              <button
                type="button"
                onClick={() => setCityMode("normal")}
                className={`rounded-lg border px-2 py-2 font-semibold ${
                  cityMode === "normal"
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                }`}
              >
                일반 도시 (15.2%)
              </button>
              <button
                type="button"
                onClick={() => setCityMode("custom")}
                className={`rounded-lg border px-2 py-2 font-semibold ${
                  cityMode === "custom"
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                }`}
              >
                은신처/직접 입력
              </button>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={useFocus}
                  onChange={(e) => setUseFocus(e.target.checked)}
                  className="accent-amberforge-500"
                />
                집중 포인트 적용
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={reCraftReturned}
                  onChange={(e) => setReCraftReturned(e.target.checked)}
                  className="accent-amberforge-500"
                />
                반환 재료 추가 제작
              </label>
            </div>

            {useFocus && (
              <div className="space-y-3 rounded-xl border border-amberforge-500/30 bg-amberforge-500/5 p-3.5 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-slate-400">보유 집중 포인트 (P)</span>
                    <input
                      type="number"
                      min={0}
                      max={30000}
                      value={availableFocus}
                      onChange={(e) =>
                        setAvailableFocus(
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">1회당 집중 소모</span>
                    <input
                      type="number"
                      min={1}
                      disabled={autoSpec}
                      value={autoSpec ? appliedFocusCost : manualFocusCost}
                      onChange={(e) =>
                        setManualFocusCost(
                          Math.max(1, Number(e.target.value) || 1),
                        )
                      }
                      className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums disabled:opacity-70"
                    />
                  </label>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-200">
                  <input
                    type="checkbox"
                    checked={autoSpec}
                    onChange={(e) => setAutoSpec(e.target.checked)}
                    className="accent-amberforge-500"
                  />
                  숙련도 자동 반영 (FCE {formatNum(totalFce)})
                </label>

                {autoSpec && (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400">
                        해당 장비 전문화 (0~100)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={specLevel}
                        onChange={(e) =>
                          setSpecLevel(
                            Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          )
                        }
                        className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400">
                        같은 트리 타 전문화 합계
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={700}
                        value={otherSpecSum}
                        onChange={(e) =>
                          setOtherSpecSum(
                            Math.min(700, Math.max(0, Number(e.target.value) || 0)),
                          )
                        }
                        className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                      />
                    </label>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300 tabular-nums">
                    <span>집중 사용량</span>
                    <span>
                      사용 {formatNum(calc.usedFocus)} P / 잔여{" "}
                      {formatNum(calc.remFocus)} P
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-obsidian-900">
                    <div
                      className="h-full rounded-full bg-amberforge-400"
                      style={{ width: `${focusPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400">일일 보너스 (%p)</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={dailyBonusPct}
                  onChange={(e) =>
                    setDailyBonusPct(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400">미집중 RRR (%)</span>
                <input
                  type="number"
                  step="0.1"
                  disabled={cityMode !== "custom"}
                  placeholder={String(autoNoFocusRrr)}
                  value={
                    cityMode === "custom"
                      ? customNoFocusRrr
                      : String(autoNoFocusRrr)
                  }
                  onChange={(e) => setCustomNoFocusRrr(e.target.value)}
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums disabled:opacity-70"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400">집중 RRR (%)</span>
                <input
                  type="number"
                  step="0.1"
                  disabled={cityMode !== "custom"}
                  placeholder={String(autoFocusRrr)}
                  value={
                    cityMode === "custom" ? customFocusRrr : String(autoFocusRrr)
                  }
                  onChange={(e) => setCustomFocusRrr(e.target.value)}
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums disabled:opacity-70"
                />
              </label>
            </div>

            <div className="space-y-1.5 rounded-xl border border-obsidian-800 bg-obsidian-950/75 p-3.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400">전체 적용 반환율 (RRR)</span>
                <span className="font-bold text-amberforge-300">
                  {calc.blendedRrr.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">최종 제작 생산량</span>
                <span className="font-bold text-slate-100">
                  {formatNum(calc.totalOutput)}개
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>집중 {formatNum(calc.focusedCrafts)}개</span>
                <span>미집중 {formatNum(calc.unfocusedCrafts)}개</span>
                <span>추가 제작 +{formatNum(calc.extraCrafts)}개</span>
              </div>
            </div>
          </section>

          {/* 제작 결과 */}
          <section className="panel-surface space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Coins className="h-4 w-4 text-amberforge-400" />
              제작 결과
            </h2>

            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">기본 재료 구매비</span>
                <span className="font-semibold text-slate-200">
                  {formatNum(calc.totalMaterialCost)} 실버
                </span>
              </div>
              {recipe.hasArtifact && (
                <div className="flex justify-between border-b border-obsidian-800 pb-2">
                  <span className="text-slate-400">아티팩트 비용 (반환 제외)</span>
                  <span className="font-semibold text-amberforge-300">
                    {formatNum(calc.totalArtifactCost)} 실버
                  </span>
                </div>
              )}
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">제작소 사용료</span>
                <span className="font-semibold text-slate-200">
                  {formatNum(calc.totalStationFee)} 실버
                </span>
              </div>
              {useJournal && (
                <div className="flex justify-between border-b border-obsidian-800 pb-2">
                  <span className="text-slate-400">일지 추가 순수익</span>
                  <span className="font-semibold text-jade-400">
                    +{formatNum(calc.totalJournalProfit)} 실버
                  </span>
                </div>
              )}
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">
                  판매 실수령 (세금 {(calc.taxRate * 100).toFixed(1)}% 차감)
                </span>
                <span className="font-bold text-slate-100">
                  {formatNum(calc.netRevenue)} 실버
                </span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                calc.netProfit >= 0
                  ? "border-jade-500/40 bg-jade-500/10"
                  : "border-crimson-500/40 bg-crimson-500/10"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  최종 순이익
                </span>
                <span
                  className={`text-2xl font-extrabold tabular-nums ${
                    calc.netProfit >= 0 ? "text-jade-400" : "text-crimson-400"
                  }`}
                >
                  {calc.netProfit >= 0 ? "+" : ""}
                  {formatNum(calc.netProfit)} 실버
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs tabular-nums">
                <span className="text-slate-300">
                  총 투자금 대비 이익률 (ROI):{" "}
                  <strong
                    className={
                      calc.roi >= 0 ? "text-jade-400" : "text-crimson-400"
                    }
                  >
                    {calc.roi >= 0 ? "+" : ""}
                    {calc.roi.toFixed(1)}%
                  </strong>
                </span>
                {calc.silverPerFocus !== null && (
                  <span className="text-amberforge-300">
                    집중당 순수익:{" "}
                    <strong>{formatNum(calc.silverPerFocus)} 실버/P</strong>
                  </span>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
