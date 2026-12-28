"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Coins,
  Globe2,
  RefreshCw,
  Search,
  TrendingUp,
} from "lucide-react";
import gearKo from "@/lib/albion/gear-ko.json";
import weaponsKo from "@/lib/albion/weapons-ko.json";
import type { GoldPricePoint, ItemMarketSnapshot } from "@/lib/albion/market";
import type { AlbionRegion } from "@/lib/albion/types";

interface CatalogItem {
  baseCode: string;
  nameKo: string;
  fixedTier: boolean;
}

const POPULAR_ITEMS: Array<{ itemId: string; label: string }> = [
  { itemId: "T6_MAIN_AXE", label: "6.0 배틀액스" },
  { itemId: "T6_2H_CLEAVER_HELL", label: "6.0 카빙 소드" },
  { itemId: "T6_2H_DUALAXE_KEEPER", label: "6.0 베어 포" },
  { itemId: "T8_MAIN_CURSEDSTAFF_AVALON", label: "8.0 섀도우콜러" },
  { itemId: "T6_ARMOR_LEATHER_SET1", label: "6.0 용병 재킷" },
  { itemId: "T6_ARMOR_LEATHER_FEY", label: "6.0 미스트워커 재킷" },
  { itemId: "T6_CAPEITEM_FW_THETFORD", label: "6.0 테트포드 망토" },
  { itemId: "T8_MEAL_STEW", label: "8.0 소고기 스튜" },
  { itemId: "T6_PLANKS", label: "6.0 판자 (가공 목재)" },
  { itemId: "T6_METALBAR", label: "6.0 금속 주괴" },
];

const EXTRA_RESOURCES: CatalogItem[] = [
  { baseCode: "WOOD", nameKo: "원목 (채집)", fixedTier: false },
  { baseCode: "PLANKS", nameKo: "판자 (제련 목재)", fixedTier: false },
  { baseCode: "ORE", nameKo: "광석 (채집)", fixedTier: false },
  { baseCode: "METALBAR", nameKo: "금속 주괴 (제련 광석)", fixedTier: false },
  { baseCode: "HIDE", nameKo: "생가죽 (채집)", fixedTier: false },
  { baseCode: "LEATHER", nameKo: "가죽 (제련 가죽)", fixedTier: false },
  { baseCode: "FIBER", nameKo: "섬유 (채집)", fixedTier: false },
  { baseCode: "CLOTH", nameKo: "천 (제련 섬유)", fixedTier: false },
  { baseCode: "ROCK", nameKo: "석재 (채집)", fixedTier: false },
  { baseCode: "STONEBLOCK", nameKo: "석재 블록 (제련 돌)", fixedTier: false },
];

function buildItemCatalog(): CatalogItem[] {
  const list: CatalogItem[] = [...EXTRA_RESOURCES];
  for (const [k, v] of Object.entries(weaponsKo as Record<string, string>)) {
    list.push({ baseCode: k, nameKo: v, fixedTier: /^T\d+_/.test(k) });
  }
  for (const [k, v] of Object.entries(gearKo as Record<string, string>)) {
    if (k.endsWith("_BP")) continue;
    list.push({ baseCode: k, nameKo: v, fixedTier: /^T\d+_/.test(k) });
  }
  return list;
}

const ALL_CATALOG = buildItemCatalog();

function formatSilver(n: number): string {
  if (!n || n <= 0) return "—";
  return n.toLocaleString("ko-KR") + " 실버";
}

function formatAge(iso: string | null): string {
  if (!iso) return "기록 없음";
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.round(hours / 24)}일 전`;
}

interface GoldSignal {
  verdict: "매수 유리 (저점 구간)" | "분할 매수 / 무난" | "관망 권장 (고점 구간)" | "조정 대기 (하락세)";
  badgeClass: string;
  boxClass: string;
  headline: string;
  detail: string;
  avg: number;
  vsAvgPct: number;
  rangePos: number;
  momentumPct: number;
}

function analyzeGoldSignal(points: GoldPricePoint[]): GoldSignal {
  const prices = points.map((p) => p.price);
  const latest = prices[prices.length - 1];
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
  const vsAvgPct = avg > 0 ? ((latest - avg) / avg) * 100 : 0;
  const rangePos = max > min ? ((latest - min) / (max - min)) * 100 : 50;

  const sliceSize = Math.max(2, Math.floor(prices.length / 4));
  const recentSlice = prices.slice(-sliceSize);
  const prevSlice = prices.slice(-sliceSize * 2, -sliceSize);
  const recentAvg =
    recentSlice.reduce((a, b) => a + b, 0) / recentSlice.length;
  const prevAvg =
    prevSlice.length > 0
      ? prevSlice.reduce((a, b) => a + b, 0) / prevSlice.length
      : avg;
  const momentumPct = prevAvg > 0 ? ((recentAvg - prevAvg) / prevAvg) * 100 : 0;

  if (rangePos <= 30 && vsAvgPct <= -0.5) {
    return {
      verdict: "매수 유리 (저점 구간)",
      badgeClass: "badge-jade",
      boxClass: "border-jade-500/40 bg-jade-500/10",
      headline: "지금 사두기 좋은 구간입니다.",
      detail:
        "현재 골드 가격이 최근 평균보다 낮고 저점 부근에 머물고 있습니다. 프리미엄 연장용 골드 구매나 실버→골드 분할 매수에 유리한 타이밍입니다.",
      avg,
      vsAvgPct,
      rangePos,
      momentumPct,
    };
  }

  if (rangePos >= 75 && vsAvgPct >= 0.5) {
    return {
      verdict: "관망 권장 (고점 구간)",
      badgeClass: "badge-warn",
      boxClass: "border-crimson-500/40 bg-crimson-500/10",
      headline: "급하지 않다면 일단 지켜보는 편이 좋습니다.",
      detail:
        "현재 골드 가격이 최근 구간 상단(고점권)에서 거래 중입니다. 당장 프리미엄 결제가 급한 게 아니라면 추격 매수를 피하고 눌림목 조정을 기다려 보세요.",
      avg,
      vsAvgPct,
      rangePos,
      momentumPct,
    };
  }

  if (momentumPct <= -0.8) {
    return {
      verdict: "조정 대기 (하락세)",
      badgeClass: "badge-slate",
      boxClass: "border-sky-500/40 bg-sky-500/10",
      headline: "단기 하락 추세 — 바닥 확인 후 매수를 권장합니다.",
      detail:
        "최근 골드 시세가 내려가는 흐름입니다. 지금 전액 구매하기보다 하락세가 진정될 때까지 조금 더 기다렸다가 분할 매수하는 편이 안전합니다.",
      avg,
      vsAvgPct,
      rangePos,
      momentumPct,
    };
  }

  return {
    verdict: "분할 매수 / 무난",
    badgeClass: "badge-amber",
    boxClass: "border-amberforge-500/35 bg-amberforge-500/10",
    headline: "평균가 부근의 보합권입니다.",
    detail:
      "뚜렷한 과열이나 급락 없이 최근 평균 근처에서 움직이고 있습니다. 프리미엄 구매 목적이라면 지금 사도 무난하고, 투자 목적이라면 소액 분할 매수를 권장합니다.",
    avg,
    vsAvgPct,
    rangePos,
    momentumPct,
  };
}

function GoldChart({ points }: { points: GoldPricePoint[] }) {
  if (points.length < 2) {
    return (
      <p className="py-8 text-center text-sm text-slate-400">
        골드 시세 데이터를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.
      </p>
    );
  }
  const signal = analyzeGoldSignal(points);
  const prices = points.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = Math.max(1, max - min);
  const latest = points[points.length - 1];
  const first = points[0];
  const diff = latest.price - first.price;
  const pct = first.price > 0 ? (diff / first.price) * 100 : 0;

  const W = 680;
  const H = 200;
  const pad = 16;
  const avgY = H - pad - ((signal.avg - min) / span) * (H - pad * 2);
  const coords = points
    .map((p, i) => {
      const x = pad + (i / (points.length - 1)) * (W - pad * 2);
      const y = H - pad - ((p.price - min) / span) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-4">
      {/* Buy / Wait Recommendation Banner */}
      <div className={`rounded-xl border p-4 sm:p-5 ${signal.boxClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={signal.badgeClass}>{signal.verdict}</span>
            <h3 className="text-base font-extrabold text-slate-50">
              {signal.headline}
            </h3>
          </div>
          <span className="text-xs text-slate-300 tabular-nums">
            구간 평균 {Math.round(signal.avg).toLocaleString("ko-KR")} 실버 대비{" "}
            <b>
              {signal.vsAvgPct >= 0 ? "+" : ""}
              {signal.vsAvgPct.toFixed(2)}%
            </b>
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-200">
          {signal.detail}
        </p>
        <div className="mt-3 flex flex-wrap gap-4 border-t border-white/10 pt-3 text-[11px] text-slate-300 tabular-nums">
          <span>
            구간 내 가격 위치:{" "}
            <strong className="text-slate-100">
              {Math.round(signal.rangePos)}%
            </strong>{" "}
            (0% 최저 ~ 100% 최고)
          </span>
          <span>
            단기 추세:{" "}
            <strong className="text-slate-100">
              {signal.momentumPct >= 0.3
                ? `상승 (+${signal.momentumPct.toFixed(2)}%)`
                : signal.momentumPct <= -0.3
                  ? `하락 (${signal.momentumPct.toFixed(2)}%)`
                  : "보합"}
            </strong>
          </span>
          <span className="text-slate-400">
            ※ AODP 최근 시세 기반 참고 지표이며 패치·이벤트에 따라 변동될 수
            있습니다.
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4">
          <p className="text-xs text-slate-400">현재 골드 시세 (1골드)</p>
          <p className="mt-1 text-2xl font-extrabold text-amberforge-300 tabular-nums">
            {latest.price.toLocaleString("ko-KR")} 실버
          </p>
          <p
            className={`mt-1 text-xs font-semibold tabular-nums ${
              diff >= 0 ? "text-jade-400" : "text-crimson-400"
            }`}
          >
            {diff >= 0 ? "+" : ""}
            {diff.toLocaleString("ko-KR")} ({pct >= 0 ? "+" : ""}
            {pct.toFixed(2)}%)
          </p>
        </div>
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4">
          <p className="text-xs text-slate-400">프리미엄 30일 추정 (3,750골드)</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-100 tabular-nums">
            {Math.round((latest.price * 3750) / 1_000_000).toLocaleString("ko-KR")}M 실버
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {(latest.price * 3750).toLocaleString("ko-KR")} 실버
          </p>
        </div>
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4">
          <p className="text-xs text-slate-400">조회 구간 최저 / 최고</p>
          <p className="mt-1 text-lg font-bold text-slate-100 tabular-nums">
            {min.toLocaleString("ko-KR")} ~ {max.toLocaleString("ko-KR")}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            표본 {points.length}개 시점 (점선: 평균{" "}
            {Math.round(signal.avg).toLocaleString("ko-KR")})
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-52 w-full">
          <line
            x1={pad}
            y1={avgY}
            x2={W - pad}
            y2={avgY}
            stroke="#64748b"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={coords}
          />
        </svg>
        <div className="mt-2 flex justify-between text-[11px] text-slate-400 tabular-nums">
          <span>
            {new Date(first.timestamp).toLocaleDateString("ko-KR", {
              timeZone: "Asia/Seoul",
            })}
          </span>
          <span className="text-slate-500">
            점선: 구간 평균 ({Math.round(signal.avg).toLocaleString("ko-KR")}{" "}
            실버)
          </span>
          <span>
            {new Date(latest.timestamp).toLocaleString("ko-KR", {
              timeZone: "Asia/Seoul",
            })}
          </span>
        </div>
      </div>
    </div>
  );
}

function CraftingCalculator() {
  const [materialCost, setMaterialCost] = useState(120000);
  const [artifactCost, setArtifactCost] = useState(0);
  const [sellPrice, setSellPrice] = useState(195000);
  const [quantity, setQuantity] = useState(10);
  const [rrr, setRrr] = useState(36.7); // Royal city bonus without focus: 24.8%, with focus: 47.9%, refining city w/o focus: 36.7%, w/ focus: 53.9%
  const [stationFee, setStationFee] = useState(4500);
  const [premium, setPremium] = useState(true);

  const presets = [
    { label: "일반 도시 (15.2%)", val: 15.2 },
    { label: "제작 보너스 도시 (24.8%)", val: 24.8 },
    { label: "제련 보너스 도시 (36.7%)", val: 36.7 },
    { label: "보너스 + 집중력 제작 (47.9%)", val: 47.9 },
    { label: "보너스 + 집중력 제련 (53.9%)", val: 53.9 },
  ];

  const effectiveMaterialPerItem = materialCost * (1 - rrr / 100);
  const totalCostPerItem =
    effectiveMaterialPerItem + artifactCost + stationFee;
  const taxRate = premium ? 0.065 : 0.105; // 4% tax + 2.5% setup vs 8% + 2.5%
  const netRevenuePerItem = sellPrice * (1 - taxRate);
  const profitPerItem = Math.round(netRevenuePerItem - totalCostPerItem);
  const totalProfit = profitPerItem * quantity;
  const roi =
    totalCostPerItem > 0 ? (profitPerItem / totalCostPerItem) * 100 : 0;

  return (
    <div className="space-y-5">
      <div className="panel-surface space-y-4 p-5">
        <div>
          <h2 className="text-base font-bold text-slate-100">
            제련 · 제작 수익 계산기 (자원 반환율 RRR 반영)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            도시 제작/제련 보너스, 집중력 반환율, 아티팩트 비용(반환 제외),
            시장 세금 및 등록비를 반영해 개당 순수익과 수익률(ROI)을 계산합니다.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setRrr(p.val)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                Math.abs(rrr - p.val) < 0.05
                  ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                  : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">1개당 기본 재료비 (반환 대상)</span>
            <input
              type="number"
              min={0}
              value={materialCost}
              onChange={(e) => setMaterialCost(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">1개당 아티팩트/하트 비용 (반환 X)</span>
            <input
              type="number"
              min={0}
              value={artifactCost}
              onChange={(e) => setArtifactCost(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">예상 판매가 (1개)</span>
            <input
              type="number"
              min={0}
              value={sellPrice}
              onChange={(e) => setSellPrice(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">자원 반환율 RRR (%)</span>
            <input
              type="number"
              step="0.1"
              min={0}
              max={80}
              value={rrr}
              onChange={(e) => setRrr(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">1개당 제작소 이용료</span>
            <input
              type="number"
              min={0}
              value={stationFee}
              onChange={(e) => setStationFee(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">제작 수량 (개)</span>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) =>
                setQuantity(Math.max(1, Number(e.target.value) || 1))
              }
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-sm text-slate-100"
            />
          </label>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={premium}
            onChange={(e) => setPremium(e.target.checked)}
            className="accent-amberforge-500"
          />
          프리미엄 적용 (판매 세금 4% + 등록비 2.5% = 6.5% / 미적용 시 10.5%)
        </label>
      </div>

      {/* Results */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">실질 원가 (1개)</p>
          <p className="mt-1 text-xl font-bold text-slate-100 tabular-nums">
            {Math.round(totalCostPerItem).toLocaleString("ko-KR")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            반환 반영 재료비{" "}
            {Math.round(effectiveMaterialPerItem).toLocaleString("ko-KR")}
          </p>
        </div>
        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">세후 실수령액 (1개)</p>
          <p className="mt-1 text-xl font-bold text-slate-100 tabular-nums">
            {Math.round(netRevenuePerItem).toLocaleString("ko-KR")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            세금·수수료 {(taxRate * 100).toFixed(1)}% 차감
          </p>
        </div>
        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">1개당 순수익</p>
          <p
            className={`mt-1 text-xl font-extrabold tabular-nums ${
              profitPerItem >= 0 ? "text-jade-400" : "text-crimson-400"
            }`}
          >
            {profitPerItem >= 0 ? "+" : ""}
            {profitPerItem.toLocaleString("ko-KR")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            수익률 (ROI) {roi >= 0 ? "+" : ""}
            {roi.toFixed(1)}%
          </p>
        </div>
        <div className="panel-surface p-4">
          <p className="text-xs text-slate-400">총 예상 순수익 ({quantity}개)</p>
          <p
            className={`mt-1 text-xl font-extrabold tabular-nums ${
              totalProfit >= 0 ? "text-jade-400" : "text-crimson-400"
            }`}
          >
            {totalProfit >= 0 ? "+" : ""}
            {totalProfit.toLocaleString("ko-KR")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">실버 기준</p>
        </div>
      </div>
    </div>
  );
}

export function MarketExplorer({
  initialRegion,
  initialItem,
  initialSnapshot,
  initialGold,
}: {
  initialRegion: AlbionRegion;
  initialItem: string;
  initialSnapshot: ItemMarketSnapshot | null;
  initialGold: GoldPricePoint[];
}) {
  const [tab, setTab] = useState<"prices" | "gold" | "calc">("prices");
  const [region, setRegion] = useState<AlbionRegion>(initialRegion);
  const [itemId, setItemId] = useState(initialItem);
  const [tier, setTier] = useState(() => {
    const m = /^T(\d+)_/.exec(initialItem);
    return m ? Number(m[1]) : 6;
  });
  const [enchant, setEnchant] = useState(() => {
    const m = /@(\d+)$/.exec(initialItem);
    return m ? Number(m[1]) : 0;
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [snapshot, setSnapshot] = useState<ItemMarketSnapshot | null>(
    initialSnapshot,
  );
  const [gold, setGold] = useState<GoldPricePoint[]>(initialGold);
  const [loading, setLoading] = useState(false);

  const matches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return ALL_CATALOG.filter(
      (c) =>
        c.nameKo.toLowerCase().includes(q) ||
        c.baseCode.toLowerCase().includes(q),
    ).slice(0, 10);
  }, [searchQuery]);

  const loadPrice = useCallback(async (r: AlbionRegion, id: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/market/prices?region=${r}&item=${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: ItemMarketSnapshot;
      };
      if (json.ok && json.data) setSnapshot(json.data);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGold = useCallback(async (r: AlbionRegion) => {
    const res = await fetch(`/api/market/gold?region=${r}&count=168`, {
      cache: "no-store",
    });
    const json = (await res.json()) as {
      ok: boolean;
      data?: { points: GoldPricePoint[] };
    };
    if (json.ok && json.data) setGold(json.data.points);
  }, []);

  useEffect(() => {
    if (
      snapshot &&
      snapshot.region === region &&
      snapshot.itemId === itemId
    ) {
      return;
    }
    void loadPrice(region, itemId);
  }, [region, itemId, snapshot, loadPrice]);

  useEffect(() => {
    if (tab === "gold") {
      void loadGold(region);
    }
  }, [tab, region, loadGold]);

  function selectCatalogItem(item: CatalogItem) {
    const base = item.fixedTier ? item.baseCode : `T${tier}_${item.baseCode}`;
    const full = enchant > 0 && !item.fixedTier ? `${base}@${enchant}` : base;
    setItemId(full);
    setSearchQuery("");
  }

  function applyTierEnchant(newTier: number, newEnchant: number) {
    setTier(newTier);
    setEnchant(newEnchant);
    const stripped = itemId.split("@")[0].replace(/^T\d+_/, "");
    const nextId =
      newEnchant > 0 ? `T${newTier}_${stripped}@${newEnchant}` : `T${newTier}_${stripped}`;
    setItemId(nextId);
  }

  const currentName = useMemo(() => {
    const stripped = itemId.split("@")[0].replace(/^T\d+_/, "");
    const found = ALL_CATALOG.find(
      (c) => c.baseCode === stripped || c.baseCode === itemId.split("@")[0],
    );
    return found ? `${tier}.${enchant} ${found.nameKo}` : itemId;
  }, [itemId, tier, enchant]);

  return (
    <div className="space-y-6">
      <section className="frontier battle-hero">
        <p className="text-xs tracking-[.22em] text-amberforge-400">
          ALBION · MARKET &amp; CRAFTING
        </p>
        <h1 className="my-3 text-3xl font-extrabold text-slate-50">
          실시간 시세 · 골드 · 제작 계산기
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
          Albion Online Data Project(AODP) 기반 도시별 실시간 시세 비교, 암시장
          차익 확인, 골드 시세 추이, 제련·제작 반환율(RRR) 수익 계산기를
          한국어로 제공합니다.
        </p>
      </section>

      {/* Tabs + Region Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-obsidian-800 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("prices")}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
              tab === "prices"
                ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                : "border-obsidian-700 bg-obsidian-950 text-slate-300"
            }`}
          >
            <Coins className="h-4 w-4" />
            도시별 시세 비교
          </button>
          <button
            type="button"
            onClick={() => setTab("gold")}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
              tab === "gold"
                ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                : "border-obsidian-700 bg-obsidian-950 text-slate-300"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            골드 시세 추이
          </button>
          <button
            type="button"
            onClick={() => setTab("calc")}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
              tab === "calc"
                ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                : "border-obsidian-700 bg-obsidian-950 text-slate-300"
            }`}
          >
            <Calculator className="h-4 w-4" />
            제련 · 제작 계산기
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <Globe2 className="h-4 w-4 text-amberforge-400" />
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
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                region === id
                  ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                  : "border-obsidian-700 bg-obsidian-950 text-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "prices" && (
        <div className="space-y-5">
          {/* Search & Tier Controls */}
          <section className="panel-surface space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="한글 아이템명 검색 (예: 배틀액스, 카빙 소드, 판자, 소고기 스튜)"
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
                />
                {matches.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full rounded-lg border border-obsidian-700 bg-obsidian-950 shadow-xl">
                    {matches.map((m) => (
                      <button
                        key={m.baseCode}
                        type="button"
                        onClick={() => selectCatalogItem(m)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-slate-200 hover:bg-obsidian-800"
                      >
                        <span className="font-semibold">{m.nameKo}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {m.baseCode}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <select
                aria-label="티어"
                value={tier}
                onChange={(e) => applyTierEnchant(Number(e.target.value), enchant)}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100"
              >
                {[4, 5, 6, 7, 8].map((t) => (
                  <option key={t} value={t}>
                    T{t} 티어
                  </option>
                ))}
              </select>

              <select
                aria-label="인챈트"
                value={enchant}
                onChange={(e) => applyTierEnchant(tier, Number(e.target.value))}
                className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100"
              >
                {[0, 1, 2, 3, 4].map((en) => (
                  <option key={en} value={en}>
                    .{en} 인챈트
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void loadPrice(region, itemId)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-300 hover:border-amberforge-400"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                갱신
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {POPULAR_ITEMS.map((p) => (
                <button
                  key={p.itemId}
                  type="button"
                  onClick={() => {
                    setItemId(p.itemId);
                    const m = /^T(\d+)_/.exec(p.itemId);
                    if (m) setTier(Number(m[1]));
                    setEnchant(0);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                    itemId === p.itemId
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-800 bg-obsidian-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          {/* Selected Item Summary */}
          <section className="panel-surface space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-4">
              <Image
                unoptimized
                src={`https://render.albiononline.com/v1/item/${itemId}.png?size=96`}
                alt={currentName}
                width={56}
                height={56}
                className="rounded-xl border border-obsidian-700 bg-obsidian-950"
              />
              <div>
                <h2 className="text-xl font-extrabold text-slate-50">
                  {currentName}
                </h2>
                <p className="font-mono text-xs text-slate-400">{itemId}</p>
              </div>
              {snapshot?.lowestSell && (
                <div className="ml-auto flex flex-wrap gap-3 text-xs">
                  <div className="rounded-lg border border-jade-500/30 bg-jade-500/10 px-3 py-2">
                    <p className="text-slate-400">최저 판매가</p>
                    <p className="font-bold text-jade-400 tabular-nums">
                      {snapshot.lowestSell.cityKo} ·{" "}
                      {formatSilver(snapshot.lowestSell.price)}
                    </p>
                  </div>
                  {snapshot.highestBuy && (
                    <div className="rounded-lg border border-amberforge-500/30 bg-amberforge-500/10 px-3 py-2">
                      <p className="text-slate-400">최고 구매 오더</p>
                      <p className="font-bold text-amberforge-300 tabular-nums">
                        {snapshot.highestBuy.cityKo} ·{" "}
                        {formatSilver(snapshot.highestBuy.price)}
                      </p>
                    </div>
                  )}
                  {snapshot.arbitrageProfit && snapshot.arbitrageProfit > 0 && (
                    <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2">
                      <p className="text-slate-400">세후 예상 차익</p>
                      <p className="font-bold text-sky-300 tabular-nums">
                        +{formatSilver(snapshot.arbitrageProfit)}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-obsidian-700 text-slate-400">
                    <th className="py-2.5 pr-4">도시</th>
                    <th className="py-2.5 pr-4 text-right">최저 판매가 (즉시 구매)</th>
                    <th className="py-2.5 pr-4 text-right">판매 갱신</th>
                    <th className="py-2.5 pr-4 text-right">최고 구매가 (즉시 판매)</th>
                    <th className="py-2.5 text-right">구매 갱신</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-obsidian-800">
                  {(snapshot?.cities ?? []).map((c) => {
                    const isCheapest =
                      snapshot?.lowestSell?.city === c.city &&
                      c.sellPriceMin > 0;
                    const isBestBuy =
                      snapshot?.highestBuy?.city === c.city &&
                      c.buyPriceMax > 0;
                    return (
                      <tr key={c.city} className="hover:bg-obsidian-900/50">
                        <td className="py-3 pr-4 font-semibold text-slate-100">
                          {c.cityKo}
                          {c.city === "Black Market" && (
                            <span className="ml-1.5 rounded bg-crimson-500/20 px-1.5 py-0.5 text-[10px] text-crimson-300">
                              암시장
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-3 pr-4 text-right font-bold tabular-nums ${
                            isCheapest ? "text-jade-400" : "text-slate-200"
                          }`}
                        >
                          {formatSilver(c.sellPriceMin)}
                        </td>
                        <td className="py-3 pr-4 text-right text-slate-400">
                          {formatAge(c.sellDate)}
                        </td>
                        <td
                          className={`py-3 pr-4 text-right font-bold tabular-nums ${
                            isBestBuy ? "text-amberforge-300" : "text-slate-200"
                          }`}
                        >
                          {formatSilver(c.buyPriceMax)}
                        </td>
                        <td className="py-3 text-right text-slate-400">
                          {formatAge(c.buyDate)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === "gold" && (
        <section className="panel-surface p-5">
          <GoldChart points={gold} />
        </section>
      )}

      {tab === "calc" && <CraftingCalculator />}
    </div>
  );
}
