"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { ArrowRight, Coins, RotateCcw, Sparkles } from "lucide-react";

interface SlotSpec {
  id: string;
  label: string;
  desc: string;
  materialCount: number;
}

const SLOT_SPECS: SlotSpec[] = [
  {
    id: "2h",
    label: "양손 무기",
    desc: "단계당 384개",
    materialCount: 384,
  },
  {
    id: "1h",
    label: "한손 무기",
    desc: "단계당 288개",
    materialCount: 288,
  },
  {
    id: "armor",
    label: "갑옷 · 가방",
    desc: "단계당 192개",
    materialCount: 192,
  },
  {
    id: "small",
    label: "머리 · 신발 · 보조 · 망토",
    desc: "단계당 96개",
    materialCount: 96,
  },
];

interface TransitionSpec {
  id: string;
  from: number;
  to: number;
  label: string;
  usesRune: boolean;
  usesSoul: boolean;
  usesRelic: boolean;
}

const TRANSITIONS: TransitionSpec[] = [
  { id: "0-1", from: 0, to: 1, label: ".0 → .1 (룬)", usesRune: true, usesSoul: false, usesRelic: false },
  { id: "0-2", from: 0, to: 2, label: ".0 → .2 (룬+영혼)", usesRune: true, usesSoul: true, usesRelic: false },
  { id: "0-3", from: 0, to: 3, label: ".0 → .3 (룬+영혼+유물)", usesRune: true, usesSoul: true, usesRelic: true },
  { id: "1-2", from: 1, to: 2, label: ".1 → .2 (영혼)", usesRune: false, usesSoul: true, usesRelic: false },
  { id: "1-3", from: 1, to: 3, label: ".1 → .3 (영혼+유물)", usesRune: false, usesSoul: true, usesRelic: true },
  { id: "2-3", from: 2, to: 3, label: ".2 → .3 (유물)", usesRune: false, usesSoul: false, usesRelic: true },
];

function fmt(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

export function EnchantCalculator() {
  const [slotId, setSlotId] = useState("2h");
  const [tier, setTier] = useState(6);
  const [transitionId, setTransitionId] = useState("0-3");
  const [qty, setQty] = useState(1);

  const [baseItemPrice, setBaseItemPrice] = useState(85000);
  const [targetMarketPrice, setTargetMarketPrice] = useState(520000);
  const [runePrice, setRunePrice] = useState(210);
  const [soulPrice, setSoulPrice] = useState(320);
  const [relicPrice, setRelicPrice] = useState(550);

  const [purpose, setPurpose] = useState<"self" | "flip">("self");
  const [saleMode, setSaleMode] = useState<"order" | "instant">("order");
  const [premium, setPremium] = useState(true);

  const slot = SLOT_SPECS.find((s) => s.id === slotId) ?? SLOT_SPECS[0];
  const transition =
    TRANSITIONS.find((t) => t.id === transitionId) ?? TRANSITIONS[2];

  const calc = useMemo(() => {
    const count = Math.max(1, Math.floor(qty));
    const perStep = slot.materialCount;

    const runeCostPerItem = transition.usesRune ? perStep * runePrice : 0;
    const soulCostPerItem = transition.usesSoul ? perStep * soulPrice : 0;
    const relicCostPerItem = transition.usesRelic ? perStep * relicPrice : 0;
    const matCostPerItem = runeCostPerItem + soulCostPerItem + relicCostPerItem;
    const directTotalPerItem = baseItemPrice + matCostPerItem;

    const taxRate =
      saleMode === "instant"
        ? premium
          ? 0.04
          : 0.08
        : premium
          ? 0.065
          : 0.105;

    // Self-use: compare direct enchant cost vs buying target item on market
    const savingsPerItem = targetMarketPrice - directTotalPerItem;

    // Flip: enchant and sell target item on market (after tax)
    const netSellPerItem = Math.round(targetMarketPrice * (1 - taxRate));
    const flipProfitPerItem = netSellPerItem - directTotalPerItem;

    const primaryPerItem =
      purpose === "self" ? savingsPerItem : flipProfitPerItem;
    const primaryTotal = primaryPerItem * count;
    const totalInvestment = directTotalPerItem * count;
    const roi =
      totalInvestment > 0 ? (primaryTotal / totalInvestment) * 100 : 0;

    // Break-even market price
    const breakEvenPrice =
      purpose === "self"
        ? directTotalPerItem
        : Math.ceil(directTotalPerItem / (1 - taxRate));

    return {
      count,
      perStep,
      runeCostPerItem,
      soulCostPerItem,
      relicCostPerItem,
      matCostPerItem,
      directTotalPerItem,
      taxRate,
      netSellPerItem,
      primaryPerItem,
      primaryTotal,
      totalInvestment,
      roi,
      breakEvenPrice,
    };
  }, [
    qty,
    slot.materialCount,
    transition,
    runePrice,
    soulPrice,
    relicPrice,
    baseItemPrice,
    targetMarketPrice,
    purpose,
    saleMode,
    premium,
  ]);

  function handleReset() {
    setSlotId("2h");
    setTier(6);
    setTransitionId("0-3");
    setQty(1);
    setBaseItemPrice(85000);
    setTargetMarketPrice(520000);
    setRunePrice(210);
    setSoulPrice(320);
    setRelicPrice(550);
  }

  return (
    <div className="space-y-5">
      {/* Top Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-obsidian-700 bg-obsidian-950/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <Sparkles className="h-4 w-4 text-amberforge-400" />
          <span>
            고정된 알비온 인챈트 재료 수량(양손 384 · 한손 288 · 갑옷 192 ·
            머리/신발/보조 96)으로{" "}
            <strong className="text-amberforge-300">
              직접 인챈트 vs 완제품 구매
            </strong>{" "}
            손익을 즉시 비교합니다.
          </span>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-xs text-slate-300 hover:border-slate-500"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          초기화
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Inputs */}
        <div className="space-y-5 lg:col-span-7">
          {/* ① 장비 부위 & 단계 */}
          <section className="panel-surface space-y-4 p-5">
            <h2 className="text-sm font-extrabold text-slate-100">
              ① 장비 부위 · 인챈트 단계 선택
            </h2>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">장비 부위 (단계당 필요 룬/영혼/유물)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {SLOT_SPECS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlotId(s.id)}
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition ${
                      slotId === s.id
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
                    }`}
                  >
                    <span className="font-bold">{s.label}</span>
                    <span className="font-mono text-[11px] opacity-80">
                      {s.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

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
                <p className="text-xs text-slate-400">작업 수량</p>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) =>
                      setQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-24 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-sm font-bold text-slate-100 tabular-nums"
                  />
                  {[1, 5, 10].map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => setQty((q) => q + step)}
                      className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 py-1.5 text-xs text-slate-300 hover:border-amberforge-400"
                    >
                      +{step}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">인챈트 업그레이드 구간</p>
              <div className="flex flex-wrap gap-1.5">
                {TRANSITIONS.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => setTransitionId(tr.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                      transitionId === tr.id
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
                    }`}
                  >
                    {tr.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* ② 단가 입력 */}
          <section className="panel-surface space-y-4 p-5">
            <h2 className="text-sm font-extrabold text-slate-100">
              ② 인게임 거래소 단가 입력
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">
                  시작 장비 가격 (T{tier}.{transition.from})
                </span>
                <input
                  type="number"
                  min={0}
                  value={baseItemPrice}
                  onChange={(e) =>
                    setBaseItemPrice(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm font-bold text-slate-100 tabular-nums"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-400">
                  목표 완제품 시세 (T{tier}.{transition.to})
                </span>
                <input
                  type="number"
                  min={0}
                  value={targetMarketPrice}
                  onChange={(e) =>
                    setTargetMarketPrice(
                      Math.max(0, Number(e.target.value) || 0),
                    )
                  }
                  className="w-full rounded-lg border border-amberforge-500/40 bg-obsidian-950 px-3 py-2 text-sm font-bold text-amberforge-200 tabular-nums"
                />
              </label>
            </div>

            {/* Rune / Soul / Relic table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-obsidian-700 text-slate-400">
                    <th className="py-2 pr-3">인챈트 재료</th>
                    <th className="py-2 pr-3 text-right">필요 수량</th>
                    <th className="py-2 pr-3 text-right">개당 단가</th>
                    <th className="py-2 text-right">개당 재료비</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-obsidian-800">
                  {[
                    {
                      active: transition.usesRune,
                      code: `T${tier}_RUNE`,
                      name: `T${tier} 룬 (.0→.1)`,
                      price: runePrice,
                      setPrice: setRunePrice,
                      cost: calc.runeCostPerItem,
                    },
                    {
                      active: transition.usesSoul,
                      code: `T${tier}_SOUL`,
                      name: `T${tier} 영혼 (.1→.2)`,
                      price: soulPrice,
                      setPrice: setSoulPrice,
                      cost: calc.soulCostPerItem,
                    },
                    {
                      active: transition.usesRelic,
                      code: `T${tier}_RELIC`,
                      name: `T${tier} 유물 (.2→.3)`,
                      price: relicPrice,
                      setPrice: setRelicPrice,
                      cost: calc.relicCostPerItem,
                    },
                  ].map((row) => (
                    <tr
                      key={row.code}
                      className={row.active ? "" : "opacity-35"}
                    >
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <Image
                            unoptimized
                            src={`https://render.albiononline.com/v1/item/${row.code}.png?size=64`}
                            alt={row.name}
                            width={30}
                            height={30}
                            className="rounded border border-obsidian-700 bg-obsidian-900"
                          />
                          <span className="font-semibold text-slate-100">
                            {row.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-300">
                        {row.active ? fmt(calc.perStep) : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <input
                          type="number"
                          min={0}
                          disabled={!row.active}
                          value={row.price}
                          onChange={(e) =>
                            row.setPrice(
                              Math.max(0, Number(e.target.value) || 0),
                            )
                          }
                          className="w-24 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-1 text-right text-xs text-slate-100 tabular-nums disabled:opacity-40"
                        />
                      </td>
                      <td className="py-2.5 text-right font-bold text-slate-100 tabular-nums">
                        {row.active ? `${fmt(row.cost)} 실버` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* RIGHT: Purpose & Result */}
        <div className="space-y-5 lg:col-span-5">
          <section className="panel-surface space-y-4 p-5">
            <h2 className="text-sm font-extrabold text-slate-100">
              ③ 용도 설정
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPurpose("self")}
                className={`rounded-lg border px-3 py-2.5 font-bold ${
                  purpose === "self"
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                }`}
              >
                직접 착용 (절약 비교)
              </button>
              <button
                type="button"
                onClick={() => setPurpose("flip")}
                className={`rounded-lg border px-3 py-2.5 font-bold ${
                  purpose === "flip"
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                }`}
              >
                되팔기 플리핑 (세금 반영)
              </button>
            </div>

            {purpose === "flip" && (
              <div className="space-y-2.5 rounded-xl border border-obsidian-800 bg-obsidian-950/70 p-3 text-xs">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSaleMode("order")}
                    className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                      saleMode === "order"
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-900 text-slate-400"
                    }`}
                  >
                    판매 주문 ({premium ? "6.5%" : "10.5%"})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleMode("instant")}
                    className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                      saleMode === "instant"
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-900 text-slate-400"
                    }`}
                  >
                    즉시 판매 ({premium ? "4.0%" : "8.0%"})
                  </button>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={premium}
                    onChange={(e) => setPremium(e.target.checked)}
                    className="accent-amberforge-500"
                  />
                  프리미엄 적용
                </label>
              </div>
            )}
          </section>

          <section className="panel-surface space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-100">
              <Coins className="h-4 w-4 text-amberforge-400" />
              인챈트 손익 결과 (T{tier}.{transition.from}
              <ArrowRight className="inline h-3.5 w-3.5 text-amberforge-400" />
              T{tier}.{transition.to})
            </h2>

            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">시작 장비 단가</span>
                <span className="font-semibold text-slate-200">
                  {fmt(baseItemPrice)} 실버
                </span>
              </div>
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">룬 · 영혼 · 유물 합계 (개당)</span>
                <span className="font-semibold text-slate-200">
                  {fmt(calc.matCostPerItem)} 실버
                </span>
              </div>
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">직접 인챈트 원가 (개당)</span>
                <span className="font-bold text-slate-100">
                  {fmt(calc.directTotalPerItem)} 실버
                </span>
              </div>
              <div className="flex justify-between border-b border-obsidian-800 pb-2">
                <span className="text-slate-400">
                  {purpose === "self"
                    ? "완제품 시장 구매가 (개당)"
                    : `완제품 세후 실수령 (세금 ${(calc.taxRate * 100).toFixed(1)}%)`}
                </span>
                <span className="font-bold text-amberforge-300">
                  {fmt(
                    purpose === "self"
                      ? targetMarketPrice
                      : calc.netSellPerItem,
                  )}{" "}
                  실버
                </span>
              </div>
              <div className="flex justify-between pb-1">
                <span className="text-slate-400">손익분기 완제품 가격</span>
                <span className="font-semibold text-slate-300">
                  {fmt(calc.breakEvenPrice)} 실버
                </span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                calc.primaryPerItem >= 0
                  ? "border-jade-500/40 bg-jade-500/10"
                  : "border-crimson-500/40 bg-crimson-500/10"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={
                    calc.primaryPerItem >= 0 ? "badge-jade" : "badge-warn"
                  }
                >
                  {calc.primaryPerItem >= 0
                    ? "직접 인챈트 유리"
                    : "완제품 구매 유리"}
                </span>
                <span className="text-xs text-slate-300 tabular-nums">
                  총 {calc.count}개 기준
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  {purpose === "self" ? "총 절약 금액" : "총 세후 순이익"}
                </span>
                <span
                  className={`text-2xl font-extrabold tabular-nums ${
                    calc.primaryTotal >= 0
                      ? "text-jade-400"
                      : "text-crimson-400"
                  }`}
                >
                  {calc.primaryTotal >= 0 ? "+" : ""}
                  {fmt(calc.primaryTotal)} 실버
                </span>
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-2 text-xs text-slate-300 tabular-nums">
                <span>
                  개당{" "}
                  <strong
                    className={
                      calc.primaryPerItem >= 0
                        ? "text-jade-400"
                        : "text-crimson-400"
                    }
                  >
                    {calc.primaryPerItem >= 0 ? "+" : ""}
                    {fmt(calc.primaryPerItem)} 실버
                  </strong>
                </span>
                <span>
                  수익률{" "}
                  <strong
                    className={
                      calc.roi >= 0 ? "text-jade-400" : "text-crimson-400"
                    }
                  >
                    {calc.roi >= 0 ? "+" : ""}
                    {calc.roi.toFixed(1)}%
                  </strong>
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
