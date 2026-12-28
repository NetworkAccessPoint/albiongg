"use client";

import { CalculationSummary } from "./calculation-summary";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Flame, RotateCcw, Trophy } from "lucide-react";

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
  { key: "ore", label: "광석", rawName: "광석", refinedName: "금속 주괴", rawCode: "ORE", refinedCode: "METALBAR", bonusCity: "테트포드", allowEnchant: true },
  { key: "wood", label: "목재", rawName: "원목", refinedName: "판자", rawCode: "WOOD", refinedCode: "PLANKS", bonusCity: "포트 스털링", allowEnchant: true },
  { key: "fiber", label: "섬유", rawName: "섬유", refinedName: "천", rawCode: "FIBER", refinedCode: "CLOTH", bonusCity: "림허스트", allowEnchant: true },
  { key: "hide", label: "가죽", rawName: "생가죽", refinedName: "가죽", rawCode: "HIDE", refinedCode: "LEATHER", bonusCity: "마트록", allowEnchant: true },
  { key: "stone", label: "암석", rawName: "석재", refinedName: "석재 블록", rawCode: "ROCK", refinedCode: "STONEBLOCK", bonusCity: "브리지워치", allowEnchant: false },
];

const RAW_PER_CRAFT: Record<number, number> = { 4: 2, 5: 3, 6: 4, 7: 5, 8: 5 };
const BASE_NUTRITION: Record<number, number> = { 4: 1.8, 5: 3.6, 6: 7.2, 7: 14.4, 8: 28.8 };

const DEFAULT_RAW: Record<number, number> = { 4: 95, 5: 320, 6: 1150, 7: 3400, 8: 11500 };
const DEFAULT_REFINED: Record<number, number> = { 3: 110, 4: 290, 5: 1050, 6: 4200, 7: 14500, 8: 48000 };

function makeItemId(tier: number, code: string, enchant: number): string {
  if (enchant <= 0 || tier <= 3) return `T${tier}_${code}`;
  return `T${tier}_${code}_LEVEL${enchant}@${enchant}`;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

export function RefiningChainCalculator() {
  const [resourceKey, setResourceKey] = useState<ResourceKey>("ore");
  const [enchant, setEnchant] = useState(0);
  const [startTier, setStartTier] = useState(4);
  const [initialPrevQty, setInitialPrevQty] = useState(500);

  const [useFocus, setUseFocus] = useState(false);
  const [dailyBonusPct, setDailyBonusPct] = useState(0);
  const [stationFeePer100, setStationFeePer100] = useState(1000);
  const [saleMode, setSaleMode] = useState<"order" | "instant">("order");
  const [premium, setPremium] = useState(true);

  const [rawPrices, setRawPrices] = useState<Record<number, number>>(DEFAULT_RAW);
  const [refinedPrices, setRefinedPrices] =
    useState<Record<number, number>>(DEFAULT_REFINED);

  const resource =
    RESOURCES.find((r) => r.key === resourceKey) ?? RESOURCES[0];
  const effectiveEnchant = resource.allowEnchant ? enchant : 0;

  // RRR in bonus city: 58% base (+59% with focus) + daily bonus
  const prodBonus = (useFocus ? 117 : 58) + dailyBonusPct;
  const rrrPct = Math.round((1 - 1 / (1 + prodBonus / 100)) * 1000) / 10;
  const rrr = rrrPct / 100;

  const taxRate =
    saleMode === "instant"
      ? premium
        ? 0.04
        : 0.08
      : premium
        ? 0.065
        : 0.105;

  const steps = useMemo(() => {
    const rows: Array<{
      tier: number;
      inputPrevQty: number;
      rawNeededQty: number;
      outputQty: number;
      stepRawCost: number;
      stepFee: number;
      cumulativeInvestment: number;
      netRevenueIfSold: number;
      cumulativeProfit: number;
      roi: number;
    }> = [];

    const startPrevPrice = refinedPrices[startTier - 1] ?? 0;
    let currentPrevQty = Math.max(1, Math.floor(initialPrevQty));
    let cumulativeInvestment = currentPrevQty * startPrevPrice;

    for (let t = startTier; t <= 8; t++) {
      const rawPerUnit = RAW_PER_CRAFT[t] ?? 3;
      const rawNeededQty = currentPrevQty * rawPerUnit;
      const outputQty = Math.max(1, Math.floor(currentPrevQty / (1 - rrr)));

      const stepRawCost = rawNeededQty * (rawPrices[t] ?? 0);
      const nutrition =
        (BASE_NUTRITION[t] ?? 3.6) * Math.pow(2, effectiveEnchant);
      const stepFee = Math.round(((nutrition / 100) * stationFeePer100) * outputQty);

      cumulativeInvestment += stepRawCost + stepFee;

      const sellUnit = refinedPrices[t] ?? 0;
      const netRevenueIfSold = Math.round(outputQty * sellUnit * (1 - taxRate));
      const cumulativeProfit = netRevenueIfSold - cumulativeInvestment;
      const roi =
        cumulativeInvestment > 0
          ? (cumulativeProfit / cumulativeInvestment) * 100
          : 0;

      rows.push({
        tier: t,
        inputPrevQty: currentPrevQty,
        rawNeededQty,
        outputQty,
        stepRawCost,
        stepFee,
        cumulativeInvestment,
        netRevenueIfSold,
        cumulativeProfit,
        roi,
      });

      currentPrevQty = outputQty;
    }

    return rows;
  }, [
    startTier,
    initialPrevQty,
    rawPrices,
    refinedPrices,
    rrr,
    effectiveEnchant,
    stationFeePer100,
    taxRate,
  ]);

  const bestProfitStep = useMemo(() => {
    if (steps.length === 0) return null;
    return steps.reduce((best, cur) =>
      cur.cumulativeProfit > best.cumulativeProfit ? cur : best,
    );
  }, [steps]);

  function handleReset() {
    setStartTier(4);
    setInitialPrevQty(500);
    setUseFocus(false);
    setDailyBonusPct(0);
    setStationFeePer100(1000);
    setRawPrices(DEFAULT_RAW);
    setRefinedPrices(DEFAULT_REFINED);
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-xs text-slate-300">T{startTier}부터 T8까지 누적 수익을 비교합니다.</p>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-xs text-slate-300 hover:border-slate-500"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          초기화
        </button>
      </div>

      {bestProfitStep && <CalculationSummary label={`최적 T${bestProfitStep.tier} 누적 순이익`} value={bestProfitStep.cumulativeProfit} target="chain-result" />}
      {/* Controls */}
      <section className="panel-surface space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-100">
            ① 자원 · 시작 티어 · 반환율 설정
          </h2>
          <span className="badge-amber">
            보너스 도시: {resource.bonusCity} · 적용 RRR {rrrPct.toFixed(1)}%
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-1.5">
            <p className="text-xs text-slate-400">자원 종류</p>
            <div className="flex flex-wrap gap-1.5">
              {RESOURCES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => {
                    setResourceKey(r.key);
                    if (!r.allowEnchant) setEnchant(0);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    resourceKey === r.key
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-slate-400">시작 티어 · 인챈트</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {[4, 5, 6, 7].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setStartTier(t)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                    startTier === t
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  T{t}~
                </button>
              ))}
              <span className="mx-1 text-slate-600">|</span>
              {[0, 1, 2, 3, 4].map((en) => (
                <button
                  key={en}
                  type="button"
                  disabled={!resource.allowEnchant && en > 0}
                  onClick={() => setEnchant(en)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-bold disabled:opacity-30 ${
                    effectiveEnchant === en
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                  }`}
                >
                  .{en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">
                초기 T{startTier - 1} 정제재 수량
              </span>
              <input
                type="number"
                min={1}
                value={initialPrevQty}
                onChange={(e) =>
                  setInitialPrevQty(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 font-bold text-slate-100 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">100당 제련소 사용료</span>
              <input
                type="number"
                min={0}
                value={stationFeePer100}
                onChange={(e) =>
                  setStationFeePer100(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-2.5 py-1.5 text-slate-100 tabular-nums"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-obsidian-800 pt-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-200">
            <input
              type="checkbox"
              checked={useFocus}
              onChange={(e) => setUseFocus(e.target.checked)}
              className="accent-amberforge-500"
            />
            <Flame className="h-3.5 w-3.5 text-amberforge-400" />
            집중 적용 (RRR 53.9% 기준)
          </label>

          <label className="inline-flex items-center gap-2 text-slate-300">
            <span>일일 보너스(%p)</span>
            <input
              type="number"
              min={0}
              max={30}
              value={dailyBonusPct}
              onChange={(e) =>
                setDailyBonusPct(Math.max(0, Number(e.target.value) || 0))
              }
              className="w-16 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right text-slate-100 tabular-nums"
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-300">
            <input
              type="checkbox"
              checked={premium}
              onChange={(e) => setPremium(e.target.checked)}
              className="accent-amberforge-500"
            />
            프리미엄
          </label>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setSaleMode("order")}
              className={`rounded-md border px-2.5 py-1 font-semibold ${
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
              className={`rounded-md border px-2.5 py-1 font-semibold ${
                saleMode === "instant"
                  ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                  : "border-obsidian-700 bg-obsidian-950 text-slate-400"
              }`}
            >
              즉시 판매 ({premium ? "4.0%" : "8.0%"})
            </button>
          </div>
        </div>
      </section>

      {/* Best Stopping Tier Banner */}
      {bestProfitStep && (
        <div
          id="chain-result" className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
            bestProfitStep.cumulativeProfit >= 0
              ? "border-jade-500/40 bg-jade-500/10"
              : "border-crimson-500/40 bg-crimson-500/10"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amberforge-400" />
            <div>
              <p className="text-xs text-slate-300">최적 중단 티어 (최대 누적 순이익)</p>
              <p className="text-base font-extrabold text-slate-50">
                T{bestProfitStep.tier}.{effectiveEnchant} {resource.refinedName}{" "}
                단계에서 판매 시{" "}
                <span
                  className={
                    bestProfitStep.cumulativeProfit >= 0
                      ? "text-jade-400"
                      : "text-crimson-400"
                  }
                >
                  {bestProfitStep.cumulativeProfit >= 0 ? "+" : ""}
                  {fmt(bestProfitStep.cumulativeProfit)} 실버 (ROI{" "}
                  {bestProfitStep.roi >= 0 ? "+" : ""}
                  {bestProfitStep.roi.toFixed(1)}%)
                </span>
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-300 tabular-nums">
            생산량 {fmt(bestProfitStep.outputQty)}개 · 총 투자{" "}
            {fmt(bestProfitStep.cumulativeInvestment)} 실버
          </span>
        </div>
      )}

      {/* Tier-by-Tier Editable Chain Table */}
      <section className="panel-surface space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-100">
            ② 티어별 단가 입력 &amp; 체인 손익 비교표
          </h2>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300">
            <span>
              시작 재료 T{startTier - 1}.
              {startTier === 4 ? 0 : effectiveEnchant} {resource.refinedName}{" "}
              구매 단가:
            </span>
            <input
              type="number"
              min={0}
              value={refinedPrices[startTier - 1] ?? 0}
              onChange={(e) =>
                setRefinedPrices((prev) => ({
                  ...prev,
                  [startTier - 1]: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-24 rounded-md border border-amberforge-500/40 bg-obsidian-950 px-2 py-1 text-right font-bold text-slate-100 tabular-nums"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="market-table w-full text-left text-xs">
            <thead>
              <tr className="border-b border-obsidian-700 text-slate-400">
                <th className="py-2.5 pr-3">티어</th>
                <th className="py-2.5 pr-3 text-right">필요 원재료</th>
                <th className="py-2.5 pr-3 text-right">원재료 단가</th>
                <th className="py-2.5 pr-3 text-right">생산량</th>
                <th className="py-2.5 pr-3 text-right">정제재 판매가</th>
                <th className="py-2.5 pr-3 text-right">누적 투자금</th>
                <th className="py-2.5 pr-3 text-right">누적 순이익</th>
                <th className="py-2.5 text-right">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-obsidian-800 tabular-nums">
              {steps.map((s) => {
                const isBest = bestProfitStep?.tier === s.tier;
                const itemId = makeItemId(
                  s.tier,
                  resource.refinedCode,
                  effectiveEnchant,
                );
                return (
                  <tr
                    key={s.tier}
                    className={
                      isBest
                        ? "bg-amberforge-500/10"
                        : "hover:bg-obsidian-900/50"
                    }
                  >
                    <td data-label="티어" className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <Image
                          unoptimized
                          src={`https://render.albiononline.com/v1/item/${itemId}.png?size=64`}
                          alt={`T${s.tier}`}
                          width={28}
                          height={28}
                          className="rounded border border-obsidian-700 bg-obsidian-900"
                        />
                        <div>
                          <p className="font-bold text-slate-100">
                            T{s.tier}.{effectiveEnchant} {resource.refinedName}
                          </p>
                          {isBest && (
                            <span className="text-[10px] font-bold text-amberforge-400">
                              ★ 최대 수익
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td data-label="필요 원재료" className="py-3 pr-3 text-right text-slate-300">
                      {fmt(s.rawNeededQty)}개
                    </td>
                    <td data-label="원재료 단가" className="py-3 pr-3 text-right">
                      <input
                        type="number"
                        min={0}
                        aria-label={`T${s.tier} 원재료 단가`}
                        value={rawPrices[s.tier] ?? 0}
                        onChange={(e) =>
                          setRawPrices((prev) => ({
                            ...prev,
                            [s.tier]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-24 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right text-xs text-slate-100"
                      />
                    </td>
                    <td data-label="생산량" className="py-3 pr-3 text-right font-semibold text-slate-200">
                      {fmt(s.outputQty)}개
                    </td>
                    <td data-label="정제재 판매가" className="py-3 pr-3 text-right">
                      <input
                        type="number"
                        min={0}
                        aria-label={`T${s.tier} 정제재 판매가`}
                        value={refinedPrices[s.tier] ?? 0}
                        onChange={(e) =>
                          setRefinedPrices((prev) => ({
                            ...prev,
                            [s.tier]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-24 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right text-xs text-amberforge-200"
                      />
                    </td>
                    <td data-label="누적 투자금" className="py-3 pr-3 text-right text-slate-300">
                      {fmt(s.cumulativeInvestment)}
                    </td>
                    <td data-label="누적 순이익"
                      className={`py-3 pr-3 text-right font-extrabold ${
                        s.cumulativeProfit >= 0
                          ? "text-jade-400"
                          : "text-crimson-400"
                      }`}
                    >
                      {s.cumulativeProfit >= 0 ? "+" : ""}
                      {fmt(s.cumulativeProfit)}
                    </td>
                    <td data-label="ROI"
                      className={`py-3 text-right font-bold ${
                        s.roi >= 0 ? "text-jade-400" : "text-crimson-400"
                      }`}
                    >
                      {s.roi >= 0 ? "+" : ""}
                      {s.roi.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
