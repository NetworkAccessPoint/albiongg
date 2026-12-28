"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Coins,
  Flame,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { AlbionRegion } from "@/lib/albion/types";

type ResourceKey = "ore" | "wood" | "fiber" | "hide" | "stone";

interface ResourceMeta {
  key: ResourceKey;
  label: string;
  rawName: string;
  refinedName: string;
  rawCode: string;
  refinedCode: string;
  bonusCity: string;
  allowEnchant: boolean;
}

const RESOURCES: ResourceMeta[] = [
  {
    key: "ore",
    label: "광석",
    rawName: "광석",
    refinedName: "금속 주괴",
    rawCode: "ORE",
    refinedCode: "METALBAR",
    bonusCity: "테트포드",
    allowEnchant: true,
  },
  {
    key: "wood",
    label: "목재",
    rawName: "원목",
    refinedName: "판자",
    rawCode: "WOOD",
    refinedCode: "PLANKS",
    bonusCity: "포트 스털링",
    allowEnchant: true,
  },
  {
    key: "fiber",
    label: "섬유",
    rawName: "섬유",
    refinedName: "천",
    rawCode: "FIBER",
    refinedCode: "CLOTH",
    bonusCity: "림허스트",
    allowEnchant: true,
  },
  {
    key: "hide",
    label: "가죽",
    rawName: "생가죽",
    refinedName: "가죽",
    rawCode: "HIDE",
    refinedCode: "LEATHER",
    bonusCity: "마트록",
    allowEnchant: true,
  },
  {
    key: "stone",
    label: "암석",
    rawName: "석재",
    refinedName: "석재 블록",
    rawCode: "ROCK",
    refinedCode: "STONEBLOCK",
    bonusCity: "브리지워치",
    allowEnchant: false,
  },
];

const RAW_PER_CRAFT: Record<number, number> = {
  4: 2,
  5: 3,
  6: 4,
  7: 5,
  8: 5,
};

// Base focus cost before FCE reduction (T4..T8 × .0..4)
const BASE_FOCUS: Record<number, number[]> = {
  4: [54, 94, 164, 287, 503],
  5: [94, 164, 287, 503, 880],
  6: [164, 287, 503, 880, 1540],
  7: [287, 503, 880, 1540, 2695],
  8: [503, 880, 1540, 2695, 4716],
};

// Base item nutrition per single craft (used for station fee per 100 nutrition)
const BASE_NUTRITION: Record<number, number> = {
  4: 1.8,
  5: 3.6,
  6: 7.2,
  7: 14.4,
  8: 28.8,
};

function makeResourceItemId(
  tier: number,
  code: string,
  enchant: number,
): string {
  if (enchant <= 0) return `T${tier}_${code}`;
  return `T${tier}_${code}_LEVEL${enchant}@${enchant}`;
}

function makeRefinedItemId(
  tier: number,
  code: string,
  enchant: number,
): string {
  if (enchant <= 0) return `T${tier}_${code}`;
  return `T${tier}_${code}_LEVEL${enchant}@${enchant}`;
}

function formatNum(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

export function RefiningCalculator({
  region,
  onCompareCityPrice,
}: {
  region: AlbionRegion;
  onCompareCityPrice: (itemId: string) => void;
}) {
  // ① 제련 선택
  const [resourceKey, setResourceKey] = useState<ResourceKey>("ore");
  const [tier, setTier] = useState(5);
  const [enchant, setEnchant] = useState(0);
  const [initialQty, setInitialQty] = useState(1000);

  // ② 제련 재료 단가
  const [rawUnitPrice, setRawUnitPrice] = useState(320);
  const [prevRefinedUnitPrice, setPrevRefinedUnitPrice] = useState(1100);

  // ③ 제련 설정
  const [stationFeePer100, setStationFeePer100] = useState(1000);

  // ④ 판매 설정
  const [sellUnitPrice, setSellUnitPrice] = useState(2800);
  const [saleMode, setSaleMode] = useState<"order" | "instant">("order");
  const [premium, setPremium] = useState(true);

  // 계산 설정 (집중 / 숙련도 / 반환율)
  const [useFocus, setUseFocus] = useState(false);
  const [reRefineReturned, setReRefineReturned] = useState(true);
  const [availableFocus, setAvailableFocus] = useState(30000);
  const [autoSpec, setAutoSpec] = useState(true);
  const [fceMode, setFceMode] = useState<"spec" | "direct">("spec");
  const [currentTierSpec, setCurrentTierSpec] = useState(100);
  const [otherTiersSpecSum, setOtherTiersSpecSum] = useState(200);
  const [directFce, setDirectFce] = useState(34000);
  const [manualFocusCost, setManualFocusCost] = useState(94);

  // 보너스 / 반환율 오버라이드
  const [dailyBonusPct, setDailyBonusPct] = useState(0);
  const [customNoFocusRrr, setCustomNoFocusRrr] = useState<string>("");
  const [customFocusRrr, setCustomFocusRrr] = useState<string>("");

  // AODP 시세 자동 불러오기 상태
  const [fetchingPrices, setFetchingPrices] = useState(false);
  const [priceNotice, setPriceNotice] = useState<string | null>(null);

  const resource =
    RESOURCES.find((r) => r.key === resourceKey) ?? RESOURCES[0];
  const effectiveEnchant = resource.allowEnchant ? enchant : 0;

  const rawPerUnit = RAW_PER_CRAFT[tier] ?? 3;
  const rawItemId = makeResourceItemId(tier, resource.rawCode, effectiveEnchant);
  const prevRefinedItemId = makeRefinedItemId(
    tier - 1,
    resource.refinedCode,
    tier === 4 ? 0 : effectiveEnchant,
  );
  const outputItemId = makeRefinedItemId(
    tier,
    resource.refinedCode,
    effectiveEnchant,
  );

  // Base & applied focus cost
  const baseFocus = BASE_FOCUS[tier]?.[effectiveEnchant] ?? 94;
  const totalFce =
    fceMode === "spec"
      ? currentTierSpec * 280 + otherTiersSpecSum * 30
      : directFce;
  const appliedFocusCost = autoSpec
    ? Math.max(1, Math.round(baseFocus / Math.pow(2, totalFce / 10000)))
    : Math.max(1, manualFocusCost);

  // RRR calculation (Bonus city base = 58% production bonus -> 36.7%, with focus = +59% -> 117% -> 53.9%)
  const autoNoFocusRrr = useMemo(() => {
    const prodBonus = 58 + dailyBonusPct;
    return Math.round((1 - 1 / (1 + prodBonus / 100)) * 1000) / 10;
  }, [dailyBonusPct]);

  const autoFocusRrr = useMemo(() => {
    const prodBonus = 117 + dailyBonusPct;
    return Math.round((1 - 1 / (1 + prodBonus / 100)) * 1000) / 10;
  }, [dailyBonusPct]);

  const noFocusRrr =
    customNoFocusRrr.trim() !== ""
      ? Math.min(85, Math.max(0, Number(customNoFocusRrr) || 0))
      : autoNoFocusRrr;
  const focusRrr =
    customFocusRrr.trim() !== ""
      ? Math.min(85, Math.max(0, Number(customFocusRrr) || 0))
      : autoFocusRrr;

  // Iterative refining simulation (handles Focus cap + Re-refining returned materials)
  const calc = useMemo(() => {
    const init = Math.max(0, Math.floor(initialQty));
    const rFocus = focusRrr / 100;
    const rNoFocus = noFocusRrr / 100;

    let remFocus = useFocus ? Math.max(0, availableFocus) : 0;
    let totalFocusedCrafts = 0;
    let totalUnfocusedCrafts = 0;
    let extraCrafts = 0;

    // Wave 0 = initial batch, Wave 1+ = re-refining returned materials
    let currentWave = init;
    let waveIndex = 0;

    while (currentWave >= 1 && waveIndex < 30) {
      const maxFocusCrafts = useFocus
        ? Math.floor(remFocus / appliedFocusCost)
        : 0;
      const focusedInWave = Math.min(currentWave, maxFocusCrafts);
      const unfocusedInWave = currentWave - focusedInWave;

      totalFocusedCrafts += focusedInWave;
      totalUnfocusedCrafts += unfocusedInWave;
      if (waveIndex > 0) {
        extraCrafts += currentWave;
      }
      remFocus -= focusedInWave * appliedFocusCost;

      if (!reRefineReturned) break;

      const returned = Math.floor(
        focusedInWave * rFocus + unfocusedInWave * rNoFocus,
      );
      if (returned < 1) break;
      currentWave = returned;
      waveIndex++;
    }

    const totalOutput = totalFocusedCrafts + totalUnfocusedCrafts;
    const usedFocus = (useFocus ? Math.max(0, availableFocus) : 0) - remFocus;
    const blendedRrr =
      totalOutput > 0
        ? ((totalFocusedCrafts * focusRrr + totalUnfocusedCrafts * noFocusRrr) /
            totalOutput)
        : noFocusRrr;

    // Material cost (paid once for initial batch)
    const rawTotalQty = init * rawPerUnit;
    const prevTotalQty = init;
    const rawTotalCost = rawTotalQty * rawUnitPrice;
    const prevTotalCost = prevTotalQty * prevRefinedUnitPrice;
    const totalMaterialCost = rawTotalCost + prevTotalCost;

    // Station fee across ALL crafts (initial + re-refined)
    const nutrition =
      (BASE_NUTRITION[tier] ?? 3.6) * Math.pow(2, effectiveEnchant);
    const feePerCraft = (nutrition / 100) * stationFeePer100;
    const totalStationFee = Math.round(feePerCraft * totalOutput);

    // Sales revenue & taxes
    const taxRate =
      saleMode === "instant"
        ? premium
          ? 0.04
          : 0.08
        : premium
          ? 0.065
          : 0.105;
    const grossRevenue = totalOutput * sellUnitPrice;
    const netRevenue = Math.round(grossRevenue * (1 - taxRate));

    const totalInvestment = totalMaterialCost + totalStationFee;
    const netProfit = netRevenue - totalInvestment;
    const roi = totalInvestment > 0 ? (netProfit / totalInvestment) * 100 : 0;
    const silverPerFocus = usedFocus > 0 ? netProfit / usedFocus : null;

    return {
      totalOutput,
      totalFocusedCrafts,
      totalUnfocusedCrafts,
      extraCrafts,
      usedFocus,
      remFocus,
      blendedRrr,
      rawTotalQty,
      prevTotalQty,
      rawTotalCost,
      prevTotalCost,
      totalMaterialCost,
      feePerCraft,
      totalStationFee,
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
    reRefineReturned,
    rawPerUnit,
    rawUnitPrice,
    prevRefinedUnitPrice,
    tier,
    effectiveEnchant,
    stationFeePer100,
    saleMode,
    premium,
    sellUnitPrice,
  ]);

  async function handleFetchLivePrices() {
    setFetchingPrices(true);
    setPriceNotice(null);
    try {
      const ids = [rawItemId, prevRefinedItemId, outputItemId];
      const res = await fetch(
        `/api/market/prices?region=${region}&items=${encodeURIComponent(ids.join(","))}`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: Record<string, number>;
      };
      if (!res.ok || !json.ok || !json.data) {
        setPriceNotice("AODP 시세를 불러오지 못했습니다. 직접 입력해 주세요.");
        return;
      }
      let filled = 0;
      if (json.data[rawItemId]) {
        setRawUnitPrice(json.data[rawItemId]);
        filled++;
      }
      if (json.data[prevRefinedItemId]) {
        setPrevRefinedUnitPrice(json.data[prevRefinedItemId]);
        filled++;
      }
      if (json.data[outputItemId]) {
        setSellUnitPrice(json.data[outputItemId]);
        filled++;
      }
      setPriceNotice(
        filled > 0
          ? `AODP 실시간 최저가 ${filled}/3개 항목 자동 반영됨 (미조회 항목은 직접 수정 가능)`
          : "해당 티어/인챈트 시세 데이터가 없어 직접 입력이 필요합니다.",
      );
    } catch {
      setPriceNotice("네트워크 오류로 시세를 불러오지 못했습니다.");
    } finally {
      setFetchingPrices(false);
    }
  }

  function handleReset() {
    setInitialQty(1000);
    setStationFeePer100(1000);
    setDailyBonusPct(0);
    setCustomNoFocusRrr("");
    setCustomFocusRrr("");
    setUseFocus(false);
    setReRefineReturned(true);
  }

  const focusUsedPct =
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
            자원·티어·인챈트를 선택한 뒤{" "}
            <strong className="text-amberforge-300">실시간 시세 채우기</strong>를
            누르면 재료비와 판매가가 자동 입력됩니다.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleFetchLivePrices}
            disabled={fetchingPrices}
            className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${fetchingPrices ? "animate-spin" : ""}`}
            />
            {fetchingPrices ? "시세 불러오는 중..." : "실시간 시세 채우기"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-xs text-slate-300 hover:border-slate-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            초기화
          </button>
        </div>
      </div>

      {priceNotice && (
        <p className="rounded-lg border border-amberforge-500/30 bg-amberforge-500/10 px-3.5 py-2 text-xs text-amberforge-300">
          {priceNotice}
        </p>
      )}

      {/* Two-Column Refining Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: ①~④ */}
        <div className="space-y-5 lg:col-span-7">
          {/* ① 제련 선택 */}
          <section className="panel-surface space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-100">
                ① 제련 선택
              </h2>
              <span className="badge-amber">
                보너스 도시: {resource.bonusCity}
              </span>
            </div>

            {/* Resource Type */}
            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">자원 종류</p>
              <div className="flex flex-wrap gap-2">
                {RESOURCES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => {
                      setResourceKey(r.key);
                      if (!r.allowEnchant) setEnchant(0);
                    }}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                      resourceKey === r.key
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tier & Enchant */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs text-slate-400">티어</p>
                <div className="flex flex-wrap gap-1.5">
                  {[4, 5, 6, 7, 8].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTier(t)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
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
                <p className="text-xs text-slate-400">
                  인챈트 {!resource.allowEnchant && "(암석은 .0 고정)"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[0, 1, 2, 3, 4].map((en) => {
                    const disabled = !resource.allowEnchant && en > 0;
                    return (
                      <button
                        key={en}
                        type="button"
                        disabled={disabled}
                        onClick={() => setEnchant(en)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-30 ${
                          effectiveEnchant === en
                            ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                            : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                        }`}
                      >
                        .{en}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Initial Qty + Quick Add */}
            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">최초 제련 수량</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={initialQty}
                  onChange={(e) =>
                    setInitialQty(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-32 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm font-bold text-slate-100 tabular-nums"
                />
                {[10, 100, 1000].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setInitialQty((q) => q + step)}
                    className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-2 text-xs font-semibold text-slate-300 hover:border-amberforge-400 hover:text-amberforge-300"
                  >
                    +{step.toLocaleString("ko-KR")}
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Refined Item Preview */}
            <div className="flex items-center gap-3.5 rounded-xl border border-obsidian-700 bg-obsidian-950/80 p-3.5">
              <Image
                unoptimized
                src={`https://render.albiononline.com/v1/item/${outputItemId}.png?size=96`}
                alt={resource.refinedName}
                width={48}
                height={48}
                className="rounded-lg border border-obsidian-700 bg-obsidian-900"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-slate-50">
                  T{tier}.{effectiveEnchant} {resource.refinedName}
                </p>
                <p className="text-xs text-slate-400">
                  T{tier}.{effectiveEnchant} {resource.rawName} ×{rawPerUnit} + T
                  {tier - 1}.{tier === 4 ? 0 : effectiveEnchant}{" "}
                  {resource.refinedName} ×1 → {resource.refinedName} ×1
                </p>
              </div>
              <span className="hidden rounded-md bg-amberforge-500/15 px-2.5 py-1 text-[11px] font-bold text-amberforge-300 sm:inline">
                {resource.bonusCity} 제련 보너스
              </span>
            </div>
          </section>

          {/* ② 제련 재료 */}
          <section className="panel-surface space-y-3 p-5">
            <h2 className="text-sm font-extrabold text-slate-100">
              ② 제련 재료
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
                  <tr>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <Image
                          unoptimized
                          src={`https://render.albiononline.com/v1/item/${rawItemId}.png?size=64`}
                          alt={resource.rawName}
                          width={32}
                          height={32}
                          className="rounded border border-obsidian-700 bg-obsidian-900"
                        />
                        <span className="font-semibold text-slate-100">
                          T{tier}.{effectiveEnchant} {resource.rawName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right tabular-nums text-slate-300">
                      {rawPerUnit}
                    </td>
                    <td className="py-3 pr-3 text-right tabular-nums text-slate-200">
                      {formatNum(calc.rawTotalQty)}
                    </td>
                    <td className="py-3 pr-3 text-right">
                      <input
                        type="number"
                        min={0}
                        aria-label="원재료 단가"
                        value={rawUnitPrice}
                        onChange={(e) =>
                          setRawUnitPrice(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-24 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right text-xs text-slate-100 tabular-nums"
                      />
                    </td>
                    <td className="py-3 text-right font-bold text-slate-100 tabular-nums">
                      {formatNum(calc.rawTotalCost)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <Image
                          unoptimized
                          src={`https://render.albiononline.com/v1/item/${prevRefinedItemId}.png?size=64`}
                          alt={resource.refinedName}
                          width={32}
                          height={32}
                          className="rounded border border-obsidian-700 bg-obsidian-900"
                        />
                        <span className="font-semibold text-slate-100">
                          T{tier - 1}.{tier === 4 ? 0 : effectiveEnchant}{" "}
                          {resource.refinedName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right tabular-nums text-slate-300">
                      1
                    </td>
                    <td className="py-3 pr-3 text-right tabular-nums text-slate-200">
                      {formatNum(calc.prevTotalQty)}
                    </td>
                    <td className="py-3 pr-3 text-right">
                      <input
                        type="number"
                        min={0}
                        aria-label="하위 정제재료 단가"
                        value={prevRefinedUnitPrice}
                        onChange={(e) =>
                          setPrevRefinedUnitPrice(
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                        className="w-24 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right text-xs text-slate-100 tabular-nums"
                      />
                    </td>
                    <td className="py-3 text-right font-bold text-slate-100 tabular-nums">
                      {formatNum(calc.prevTotalCost)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* ③ 제련 설정 & ④ 판매 설정 */}
          <div className="grid gap-5 sm:grid-cols-2">
            {/* ③ 제련 설정 */}
            <section className="panel-surface space-y-3 p-5">
              <h2 className="text-sm font-extrabold text-slate-100">
                ③ 제련 설정
              </h2>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">100당 제련소 사용료</span>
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
              <div className="space-y-1 rounded-lg border border-obsidian-800 bg-obsidian-950/70 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">1개당 시설비</span>
                  <span className="font-semibold text-slate-200 tabular-nums">
                    {calc.feePerCraft.toFixed(1)} 실버
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">총 시설비 (추가 제련 포함)</span>
                  <span className="font-bold text-amberforge-300 tabular-nums">
                    {formatNum(calc.totalStationFee)} 실버
                  </span>
                </div>
              </div>
            </section>

            {/* ④ 판매 설정 */}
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
                  도시별 시세 비교 <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">정제재료 개당 판매가</span>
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

        {/* RIGHT COLUMN: 계산 설정 + 제련 결과 */}
        <div className="space-y-5 lg:col-span-5">
          {/* 계산 설정 (집중 / 숙련도 / RRR) */}
          <section className="panel-surface space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Flame className="h-4 w-4 text-amberforge-400" />
              계산 설정 (집중 · 숙련도 · 반환율)
            </h2>

            {/* Toggles */}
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
                  checked={reRefineReturned}
                  onChange={(e) => setReRefineReturned(e.target.checked)}
                  className="accent-amberforge-500"
                />
                반환 재료 추가 제련
              </label>
            </div>

            {/* Focus & Spec Section */}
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

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-200">
                    <input
                      type="checkbox"
                      checked={autoSpec}
                      onChange={(e) => setAutoSpec(e.target.checked)}
                      className="accent-amberforge-500"
                    />
                    숙련도 자동 반영
                  </label>
                  {autoSpec && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setFceMode("spec")}
                        className={`rounded px-2 py-0.5 text-[11px] ${
                          fceMode === "spec"
                            ? "bg-amberforge-500 font-bold text-obsidian-950"
                            : "bg-obsidian-900 text-slate-400"
                        }`}
                      >
                        숙련도 입력
                      </button>
                      <button
                        type="button"
                        onClick={() => setFceMode("direct")}
                        className={`rounded px-2 py-0.5 text-[11px] ${
                          fceMode === "direct"
                            ? "bg-amberforge-500 font-bold text-obsidian-950"
                            : "bg-obsidian-900 text-slate-400"
                        }`}
                      >
                        FCE 직접 입력
                      </button>
                    </div>
                  )}
                </div>

                {autoSpec && fceMode === "spec" && (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400">
                        현재 티어 전문화 (0~100, +280)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={currentTierSpec}
                        onChange={(e) =>
                          setCurrentTierSpec(
                            Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          )
                        }
                        className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400">
                        타 티어 전문화 합계 (0~400, +30)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={400}
                        value={otherTiersSpecSum}
                        onChange={(e) =>
                          setOtherTiersSpecSum(
                            Math.min(400, Math.max(0, Number(e.target.value) || 0)),
                          )
                        }
                        className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                      />
                    </label>
                  </div>
                )}

                {autoSpec && fceMode === "direct" && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">
                      총 집중 비용 효율 (FCE)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={60000}
                      value={directFce}
                      onChange={(e) =>
                        setDirectFce(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                    />
                  </label>
                )}

                <p className="text-[11px] text-amberforge-300 tabular-nums">
                  총 FCE {formatNum(totalFce)} · 기본 {baseFocus} P → 적용{" "}
                  <strong>{appliedFocusCost} P</strong> · 10,000 P ≈{" "}
                  {Math.floor(10000 / appliedFocusCost)}회
                </p>

                {/* Focus Remaining Bar */}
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
                      style={{ width: `${focusUsedPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Daily Bonus & Manual RRR Overrides */}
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
                  placeholder={String(autoNoFocusRrr)}
                  value={customNoFocusRrr}
                  onChange={(e) => setCustomNoFocusRrr(e.target.value)}
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400">집중 RRR (%)</span>
                <input
                  type="number"
                  step="0.1"
                  placeholder={String(autoFocusRrr)}
                  value={customFocusRrr}
                  onChange={(e) => setCustomFocusRrr(e.target.value)}
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
                />
              </label>
            </div>

            {/* System Calculation Display */}
            <div className="space-y-1.5 rounded-xl border border-obsidian-800 bg-obsidian-950/75 p-3.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400">전체 적용 반환율 (RRR)</span>
                <span className="font-bold text-amberforge-300">
                  {calc.blendedRrr.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">최종 제련 생산량</span>
                <span className="font-bold text-slate-100">
                  {formatNum(calc.totalOutput)}개
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>집중 {formatNum(calc.totalFocusedCrafts)}회</span>
                <span>미집중 {formatNum(calc.totalUnfocusedCrafts)}회</span>
                <span>추가 제련 +{formatNum(calc.extraCrafts)}개</span>
              </div>
            </div>
          </section>

          {/* 제련 결과 */}
          <section className="panel-surface space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Coins className="h-4 w-4 text-amberforge-400" />
              제련 결과
            </h2>

            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">원재료 구매비</span>
                <span className="font-semibold text-slate-200">
                  {formatNum(calc.totalMaterialCost)} 실버
                </span>
              </div>
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">제련소 사용료</span>
                <span className="font-semibold text-slate-200">
                  {formatNum(calc.totalStationFee)} 실버
                </span>
              </div>
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">총 투자금</span>
                <span className="font-bold text-slate-100">
                  {formatNum(calc.totalInvestment)} 실버
                </span>
              </div>
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">
                  판매 실수령 (세금 {(calc.taxRate * 100).toFixed(1)}% 차감)
                </span>
                <span className="font-bold text-slate-100">
                  {formatNum(calc.netRevenue)} 실버
                </span>
              </div>
            </div>

            {/* Final Profit Highlight */}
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
