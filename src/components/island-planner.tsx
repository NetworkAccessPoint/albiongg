"use client";

import { CalculationSummary } from "./calculation-summary";

import { useMemo, useState } from "react";
import { Flame, Home, Sprout, Users } from "lucide-react";

interface IslandLevelSpec {
  level: number;
  plots: number;
  upgradeCost: number;
  cumulativeCost: number;
}

const ISLAND_LEVELS: IslandLevelSpec[] = [
  { level: 1, plots: 1, upgradeCost: 1_000_000, cumulativeCost: 1_000_000 },
  { level: 2, plots: 2, upgradeCost: 2_000_000, cumulativeCost: 3_000_000 },
  { level: 3, plots: 5, upgradeCost: 3_500_000, cumulativeCost: 6_500_000 },
  { level: 4, plots: 8, upgradeCost: 5_500_000, cumulativeCost: 12_000_000 },
  { level: 5, plots: 12, upgradeCost: 8_500_000, cumulativeCost: 20_500_000 },
  { level: 6, plots: 16, upgradeCost: 12_500_000, cumulativeCost: 33_000_000 },
];

interface CropPreset {
  id: string;
  tier: number;
  name: string;
  bonusCity: string;
  baseSeedReturn: number; // without focus (0..1)
  focusSeedReturn: number; // with focus watering (0..1+)
  defaultSeedPrice: number;
  defaultYieldPrice: number;
}

const CROP_PRESETS: CropPreset[] = [
  { id: "carrot", tier: 1, name: "당근 (T1)", bonusCity: "림허스트", baseSeedReturn: 0.0, focusSeedReturn: 2.0, defaultSeedPrice: 1850, defaultYieldPrice: 380 },
  { id: "bean", tier: 2, name: "콩 (T2)", bonusCity: "브리지워치", baseSeedReturn: 0.33, focusSeedReturn: 1.67, defaultSeedPrice: 2800, defaultYieldPrice: 410 },
  { id: "wheat", tier: 3, name: "밀 (T3)", bonusCity: "마트록", baseSeedReturn: 0.6, focusSeedReturn: 1.4, defaultSeedPrice: 4400, defaultYieldPrice: 450 },
  { id: "turnip", tier: 4, name: "순무 (T4)", bonusCity: "포트 스털링", baseSeedReturn: 0.73, focusSeedReturn: 1.27, defaultSeedPrice: 6800, defaultYieldPrice: 470 },
  { id: "cabbage", tier: 5, name: "양배추 (T5)", bonusCity: "테트포드", baseSeedReturn: 0.8, focusSeedReturn: 1.2, defaultSeedPrice: 9500, defaultYieldPrice: 510 },
  { id: "potato", tier: 6, name: "감자 (T6)", bonusCity: "마트록", baseSeedReturn: 0.87, focusSeedReturn: 1.13, defaultSeedPrice: 14500, defaultYieldPrice: 540 },
  { id: "corn", tier: 7, name: "옥수수 (T7)", bonusCity: "브리지워치", baseSeedReturn: 0.91, focusSeedReturn: 1.09, defaultSeedPrice: 22000, defaultYieldPrice: 580 },
  { id: "pumpkin", tier: 8, name: "호박 (T8)", bonusCity: "림허스트", baseSeedReturn: 0.93, focusSeedReturn: 1.07, defaultSeedPrice: 34000, defaultYieldPrice: 620 },
  { id: "agaric", tier: 2, name: "비전 아가릭 약초 (T2)", bonusCity: "테트포드", baseSeedReturn: 0.33, focusSeedReturn: 1.67, defaultSeedPrice: 3100, defaultYieldPrice: 440 },
  { id: "foxglove", tier: 6, name: "여우장갑 약초 (T6)", bonusCity: "브레실리엔", baseSeedReturn: 0.87, focusSeedReturn: 1.13, defaultSeedPrice: 15500, defaultYieldPrice: 560 },
  { id: "mullein", tier: 7, name: "화염 뮬레인 약초 (T7)", bonusCity: "칼레온", baseSeedReturn: 0.91, focusSeedReturn: 1.09, defaultSeedPrice: 23000, defaultYieldPrice: 610 },
];

function fmt(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

export function IslandPlanner() {
  const [subTab, setSubTab] = useState<"farming" | "laborer">("farming");

  // Farming state
  const [islandLevel, setIslandLevel] = useState(6);
  const [islandCount, setIslandCount] = useState(1);
  const [cropId, setCropId] = useState("potato");
  const [seedPrice, setSeedPrice] = useState(14500);
  const [yieldPrice, setYieldPrice] = useState(540);
  const [premium, setPremium] = useState(true);
  const [cityBonus, setCityBonus] = useState(true);
  const [useFocus, setUseFocus] = useState(false);
  const [focusPerTile, setFocusPerTile] = useState(125); // Lv100 spec ~125

  // Laborer state
  const [houseCount, setHouseCount] = useState(11);
  const [laborersPerHouse, setLaborersPerHouse] = useState(3);
  const [journalTier, setJournalTier] = useState(6);
  const [happinessPct, setHappinessPct] = useState(150);
  const [fullJournalCost, setFullJournalCost] = useState(21000);
  const [baseReturnValue, setBaseReturnValue] = useState(18500); // at 100% happiness
  const [emptyJournalReturn, setEmptyJournalReturn] = useState(6500);

  const levelSpec =
    ISLAND_LEVELS.find((l) => l.level === islandLevel) ?? ISLAND_LEVELS[5];
  const crop = CROP_PRESETS.find((c) => c.id === cropId) ?? CROP_PRESETS[5];

  const farmCalc = useMemo(() => {
    const totalPlots = levelSpec.plots * Math.max(1, islandCount);
    const totalTiles = totalPlots * 9;
    const baseYieldPerTile = premium ? 9 : 4.5;
    const yieldPerTile = baseYieldPerTile * (cityBonus ? 1.1 : 1.0);
    const totalYield = totalTiles * yieldPerTile;

    const seedReturnRate = useFocus
      ? crop.focusSeedReturn
      : crop.baseSeedReturn;
    // Net seeds needed (negative means surplus seeds sold!)
    const netSeedsPerTile = 1 - seedReturnRate;
    const seedCashflow = -totalTiles * netSeedsPerTile * seedPrice;

    const taxRate = premium ? 0.065 : 0.105;
    const cropRevenue = totalYield * yieldPrice * (1 - taxRate);
    const dailyProfit = Math.round(cropRevenue + seedCashflow);
    const weeklyProfit = dailyProfit * 7;
    const monthlyProfit = dailyProfit * 30;

    const totalFocusUsed = useFocus ? totalTiles * focusPerTile : 0;
    const silverPerFocus =
      totalFocusUsed > 0 ? dailyProfit / totalFocusUsed : null;

    const totalUpgradeInvestment =
      levelSpec.cumulativeCost * Math.max(1, islandCount);
    const paybackDays =
      dailyProfit > 0 ? Math.ceil(totalUpgradeInvestment / dailyProfit) : null;

    return {
      totalPlots,
      totalTiles,
      totalYield,
      seedReturnRate,
      seedCashflow,
      cropRevenue,
      dailyProfit,
      weeklyProfit,
      monthlyProfit,
      totalFocusUsed,
      silverPerFocus,
      totalUpgradeInvestment,
      paybackDays,
    };
  }, [
    levelSpec,
    islandCount,
    premium,
    cityBonus,
    useFocus,
    crop,
    seedPrice,
    yieldPrice,
    focusPerTile,
  ]);

  const laborerCalc = useMemo(() => {
    const totalLaborers = Math.max(1, houseCount) * Math.max(1, laborersPerHouse);
    const scaledReturn = baseReturnValue * (happinessPct / 100);
    const taxRate = 0.065;
    const netPerLaborer = Math.round(
      (scaledReturn + emptyJournalReturn) * (1 - taxRate) - fullJournalCost,
    );
    const dailyProfit = netPerLaborer * totalLaborers;
    return {
      totalLaborers,
      scaledReturn,
      netPerLaborer,
      dailyProfit,
      weeklyProfit: dailyProfit * 7,
      monthlyProfit: dailyProfit * 30,
    };
  }, [
    houseCount,
    laborersPerHouse,
    baseReturnValue,
    happinessPct,
    emptyJournalReturn,
    fullJournalCost,
  ]);

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-obsidian-700 bg-obsidian-950/70 px-4 py-3">
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={subTab==="farming"} onClick={() => setSubTab("farming")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold ${
              subTab === "farming"
                ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                : "border-obsidian-700 bg-obsidian-900 text-slate-300"
            }`}
          >
            <Sprout className="h-3.5 w-3.5" />
            농사·약초
          </button>
          <button
            type="button"
            aria-pressed={subTab==="laborer"} onClick={() => setSubTab("laborer")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold ${
              subTab === "laborer"
                ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                : "border-obsidian-700 bg-obsidian-900 text-slate-300"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            노동자·일지
          </button>
        </div>
      </div>
      <CalculationSummary label={subTab === "farming" ? "농사 일일 순수익" : "노동자 순수익 · 22시간"} value={subTab === "farming" ? farmCalc.dailyProfit : laborerCalc.dailyProfit} target="island-result" />
      {subTab === "farming" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            {/* Island Level Table */}
            <section className="panel-surface space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
                  <Home className="h-4 w-4 text-amberforge-400" />
                  ① 개인 섬 레벨 &amp; 보유 섬 개수
                </h2>
                <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                  <span>섬 개수</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={islandCount}
                    onChange={(e) =>
                      setIslandCount(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-16 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right font-bold text-slate-100 tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ISLAND_LEVELS.map((l) => (
                  <button
                    key={l.level}
                    type="button"
                    onClick={() => setIslandLevel(l.level)}
                    className={`rounded-xl border p-3 text-left transition ${
                      islandLevel === l.level
                        ? "border-amberforge-400 bg-amberforge-500/15"
                        : "border-obsidian-700 bg-obsidian-950 hover:border-obsidian-500"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-100">
                        Lv.{l.level}
                      </span>
                      <span className="rounded bg-obsidian-800 px-1.5 py-0.5 text-[10px] font-bold text-amberforge-300">
                        농지 {l.plots}개
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                      누적 {(l.cumulativeCost / 1_000_000).toFixed(1)}M 실버
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* Crop Selection & Prices */}
            <section className="panel-surface space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-100">
                  ② 작물 · 약초 선택 &amp; 단가 입력
                </h2>
                <span className="badge-amber">
                  +10% 보너스 도시: {crop.bonusCity}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CROP_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCropId(c.id);
                      setSeedPrice(c.defaultSeedPrice);
                      setYieldPrice(c.defaultYieldPrice);
                    }}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold ${
                      cropId === c.id
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-800 bg-obsidian-950 text-slate-300 hover:border-obsidian-600"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-400">씨앗 구매 단가</span>
                  <input
                    type="number"
                    min={0}
                    value={seedPrice}
                    onChange={(e) =>
                      setSeedPrice(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm font-bold text-slate-100 tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-400">수확물 개당 판매가</span>
                  <input
                    type="number"
                    min={0}
                    value={yieldPrice}
                    onChange={(e) =>
                      setYieldPrice(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm font-bold text-amberforge-200 tabular-nums"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-obsidian-800 pt-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={premium}
                    onChange={(e) => setPremium(e.target.checked)}
                    className="accent-amberforge-500"
                  />
                  프리미엄 (수확량 2배)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={cityBonus}
                    onChange={(e) => setCityBonus(e.target.checked)}
                    className="accent-amberforge-500"
                  />
                  {crop.bonusCity} 농사 보너스 (+10%)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-amberforge-300">
                  <input
                    type="checkbox"
                    checked={useFocus}
                    onChange={(e) => setUseFocus(e.target.checked)}
                    className="accent-amberforge-500"
                  />
                  <Flame className="h-3.5 w-3.5" />
                  집중 물주기 (씨앗 반환 {(crop.focusSeedReturn * 100).toFixed(0)}%)
                </label>
              </div>

              {useFocus && (
                <label className="block space-y-1 text-xs">
                  <span className="text-slate-400">
                    칸당 집중 소모량 (숙련도 0 = 1000 P / 숙련도 100 = 약 125 P)
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={1000}
                    value={focusPerTile}
                    onChange={(e) =>
                      setFocusPerTile(Math.max(50, Number(e.target.value) || 125))
                    }
                    className="w-40 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-slate-100 tabular-nums"
                  />
                </label>
              )}
            </section>
          </div>

          {/* RIGHT: Farming Summary */}
          <div className="space-y-5 lg:col-span-5">
            <section id="island-result" className="panel-surface space-y-4 p-5">
              <h2 className="text-sm font-extrabold text-slate-100">
                농사 수익 요약 (총 {farmCalc.totalPlots}농지 · {farmCalc.totalTiles}칸)
              </h2>

              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between border-b border-obsidian-800 pb-2">
                  <span className="text-slate-400">일일 예상 수확량</span>
                  <span className="font-bold text-slate-100">
                    {fmt(farmCalc.totalYield)}개
                  </span>
                </div>
                <div className="flex justify-between border-b border-obsidian-800 pb-2">
                  <span className="text-slate-400">수확물 세후 매출</span>
                  <span className="font-semibold text-slate-200">
                    {fmt(farmCalc.cropRevenue)} 실버
                  </span>
                </div>
                <div className="flex justify-between border-b border-obsidian-800 pb-2">
                  <span className="text-slate-400">
                    씨앗 정산 (반환율 {(farmCalc.seedReturnRate * 100).toFixed(0)}%)
                  </span>
                  <span
                    className={`font-semibold ${
                      farmCalc.seedCashflow >= 0
                        ? "text-jade-400"
                        : "text-crimson-300"
                    }`}
                  >
                    {farmCalc.seedCashflow >= 0 ? "+" : ""}
                    {fmt(farmCalc.seedCashflow)} 실버
                  </span>
                </div>
                {useFocus && (
                  <div className="flex justify-between border-b border-obsidian-800 pb-2">
                    <span className="text-slate-400">일일 필요 집중 / 집중당 수익</span>
                    <span className="font-semibold text-amberforge-300">
                      {fmt(farmCalc.totalFocusUsed)} P ·{" "}
                      {farmCalc.silverPerFocus !== null
                        ? `${fmt(farmCalc.silverPerFocus)} 실버/P`
                        : "—"}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pb-1">
                  <span className="text-slate-400">섬 업그레이드 누적 투자금</span>
                  <span className="font-semibold text-slate-300">
                    {fmt(farmCalc.totalUpgradeInvestment)} 실버
                  </span>
                </div>
              </div>

              <div
                className={`rounded-xl border p-4 ${
                  farmCalc.dailyProfit >= 0
                    ? "border-jade-500/40 bg-jade-500/10"
                    : "border-crimson-500/40 bg-crimson-500/10"
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    일일 순수익
                  </span>
                  <span
                    className={`text-2xl font-extrabold tabular-nums ${
                      farmCalc.dailyProfit >= 0
                        ? "text-jade-400"
                        : "text-crimson-400"
                    }`}
                  >
                    {farmCalc.dailyProfit >= 0 ? "+" : ""}
                    {fmt(farmCalc.dailyProfit)} 실버
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs tabular-nums">
                  <div>
                    <p className="text-slate-400">주간 순수익 (7일)</p>
                    <p className="font-bold text-slate-100">
                      {fmt(farmCalc.weeklyProfit)} 실버
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">월간 순수익 (30일)</p>
                    <p className="font-bold text-amberforge-300">
                      {fmt(farmCalc.monthlyProfit)} 실버
                    </p>
                  </div>
                </div>
                {farmCalc.paybackDays !== null && (
                  <p className="mt-2 border-t border-white/10 pt-2 text-[11px] text-slate-300 tabular-nums">
                    섬 업그레이드 원금 회수 기간:{" "}
                    <strong className="text-jade-300">
                      약 {farmCalc.paybackDays}일
                    </strong>
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {subTab === "laborer" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="panel-surface space-y-4 p-5 lg:col-span-7">
            <h2 className="text-sm font-extrabold text-slate-100">
              노동자(길드홀 · 개인 하우스) 설정
            </h2>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">집(하우스) 개수</span>
                <input
                  type="number"
                  min={1}
                  value={houseCount}
                  onChange={(e) =>
                    setHouseCount(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 font-bold text-slate-100 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">집당 노동자 수 (길드홀 15)</span>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={laborersPerHouse}
                  onChange={(e) =>
                    setLaborersPerHouse(
                      Math.max(1, Math.min(15, Number(e.target.value) || 3)),
                    )
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 font-bold text-slate-100 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">일지 티어</span>
                <select
                  value={journalTier}
                  onChange={(e) => setJournalTier(Number(e.target.value))}
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
                >
                  {[4, 5, 6, 7, 8].map((t) => (
                    <option key={t} value={t}>
                      T{t} 일지
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">행복도 (수확률 배수)</span>
                <span className="font-bold text-amberforge-300 tabular-nums">
                  {happinessPct}%
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[100, 115, 130, 145, 150].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHappinessPct(h)}
                    className={`rounded-md border px-3 py-1 text-xs font-bold ${
                      happinessPct === h
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                    }`}
                  >
                    {h}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">T{journalTier} 꽉 찬 일지 가격</span>
                <input
                  type="number"
                  min={0}
                  value={fullJournalCost}
                  onChange={(e) =>
                    setFullJournalCost(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">100% 기준 반환 자원 가치</span>
                <input
                  type="number"
                  min={0}
                  value={baseReturnValue}
                  onChange={(e) =>
                    setBaseReturnValue(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">회수된 빈 일지 가치</span>
                <input
                  type="number"
                  min={0}
                  value={emptyJournalReturn}
                  onChange={(e) =>
                    setEmptyJournalReturn(
                      Math.max(0, Number(e.target.value) || 0),
                    )
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100 tabular-nums"
                />
              </label>
            </div>
          </section>

          <section id="island-result" className="panel-surface space-y-4 p-5 lg:col-span-5">
            <h2 className="text-sm font-extrabold text-slate-100">
              노동자 수익 요약 (총 {laborerCalc.totalLaborers}명)
            </h2>
            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">
                  행복도 {happinessPct}% 적용 반환 자원
                </span>
                <span className="font-semibold text-slate-200">
                  {fmt(laborerCalc.scaledReturn)} 실버
                </span>
              </div>
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">노동자 1명당 일일 순수익</span>
                <span
                  className={`font-bold ${
                    laborerCalc.netPerLaborer >= 0
                      ? "text-jade-400"
                      : "text-crimson-400"
                  }`}
                >
                  {laborerCalc.netPerLaborer >= 0 ? "+" : ""}
                  {fmt(laborerCalc.netPerLaborer)} 실버
                </span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                laborerCalc.dailyProfit >= 0
                  ? "border-jade-500/40 bg-jade-500/10"
                  : "border-crimson-500/40 bg-crimson-500/10"
              }`}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  전체 일일 순수익 (22시간 주기)
                </span>
                <span
                  className={`text-2xl font-extrabold tabular-nums ${
                    laborerCalc.dailyProfit >= 0
                      ? "text-jade-400"
                      : "text-crimson-400"
                  }`}
                >
                  {laborerCalc.dailyProfit >= 0 ? "+" : ""}
                  {fmt(laborerCalc.dailyProfit)} 실버
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs tabular-nums">
                <div>
                  <p className="text-slate-400">주간 순수익 (7일)</p>
                  <p className="font-bold text-slate-100">
                    {fmt(laborerCalc.weeklyProfit)} 실버
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">월간 순수익 (30일)</p>
                  <p className="font-bold text-amberforge-300">
                    {fmt(laborerCalc.monthlyProfit)} 실버
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
