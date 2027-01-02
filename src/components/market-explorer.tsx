"use client";

import { Trade } from "./trade";
import { usePageReturn } from "./use-page-return";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Download,
  Globe2,
  Hammer,
  Plus,
  Shield,
  Sparkles,
  Sprout,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import type { GoldPricePoint } from "@/lib/albion/market";
import type { AlbionRegion } from "@/lib/albion/types";
import dynamic from "next/dynamic";
import { RefiningCalculator } from "./refining-calculator";

function loadingTool() {
  return (
    <p role="status" className="panel-surface p-4 text-sm">
      계산기를 불러오는 중…
    </p>
  );
}

const CraftingCalculator = dynamic(
  () => import("./crafting-calculator").then((m) => m.CraftingCalculator),
  { loading: loadingTool },
);
const EnchantCalculator = dynamic(
  () => import("./enchant-calculator").then((m) => m.EnchantCalculator),
  { loading: loadingTool },
);
const HideoutBonusPanel = dynamic(
  () => import("./hideout-bonus-panel").then((m) => m.HideoutBonusPanel),
  { loading: loadingTool },
);
const IslandPlanner = dynamic(
  () => import("./island-planner").then((m) => m.IslandPlanner),
  { loading: loadingTool },
);

type EconomyTab =
  "trade" | "refine" | "craft" | "enchant" | "island" | "hideout" | "gold";

interface GoldSignal {
  verdict:
    | "매수 유리 (저점 구간)"
    | "분할 매수 / 무난"
    | "관망 권장 (고점 구간)"
    | "조정 대기 (하락세)";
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
  const recentAvg = recentSlice.reduce((a, b) => a + b, 0) / recentSlice.length;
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

interface GoldTrade {
  id: string;
  date: string;
  type: "buy" | "sell";
  amount: number;
  unitPrice: number;
  memo: string;
}

const PORTFOLIO_STORAGE_KEY = "albiongg_gold_portfolio_v1";

function readLedger(key: string): GoldTrade[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function position(trades: GoldTrade[]) {
  let heldGold = 0, avgBuyPrice = 0;
  for (const t of [...trades].reverse()) {
    if (t.type === "buy") {
      avgBuyPrice = (heldGold * avgBuyPrice + t.amount * t.unitPrice) / (heldGold + t.amount);
      heldGold += t.amount;
    } else {
      if (t.amount > heldGold) return null;
      heldGold -= t.amount;
      if (!heldGold) avgBuyPrice = 0;
    }
  }
  return { heldGold, avgBuyPrice };
}

function GoldPortfolio({ currentGoldPrice, region }: { currentGoldPrice: number; region: AlbionRegion }) {
  const key = PORTFOLIO_STORAGE_KEY + ":" + region;
  const [trades, setTrades] = useState(() => readLedger(key));
  const [legacy] = useState(() => readLedger(PORTFOLIO_STORAGE_KEY));
  const [type, setType] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState(1000);
  const [customPrice, setUnitPrice] = useState<number>();
  const unitPrice = customPrice ?? currentGoldPrice;
  const [memo, setMemo] = useState("");
  const [ioNotice, setIoNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const refresh = (event?: StorageEvent) => {
      if (event && event.key && event.key !== key) return;
      setTrades(readLedger(key));
    };
    window.addEventListener("storage", refresh);
    refresh();
    return () => window.removeEventListener("storage", refresh);
  }, [key]);

  async function save(next: GoldTrade[], message: string | null = null) {
    if (!position(next)) {
      setIoNotice("보유 수량을 초과하는 매도가 있습니다. 거래 순서와 수량을 확인하세요.");
      return false;
    }
    const write = () => {
      const stored = JSON.parse(window.localStorage.getItem(key) ?? "[]");
      if (JSON.stringify(stored) !== JSON.stringify(trades)) {
        if (Array.isArray(stored)) setTrades(stored);
        setIoNotice("다른 탭의 변경 사항을 반영했습니다. 거래를 확인하고 다시 시도하세요.");
        return false;
      }
      window.localStorage.setItem(key, JSON.stringify(next));
      setTrades(next);
      setIoNotice(message);
      return true;
    };
    try {
      return navigator.locks ? await navigator.locks.request(key, write) : write();
    } catch {
      setIoNotice("브라우저에 저장하지 못했습니다. 저장 공간과 권한을 확인하세요.");
      return false;
    }
  }

  const summary = useMemo(() => {
    const { heldGold, avgBuyPrice } = position(trades) ?? { heldGold: 0, avgBuyPrice: 0 };
    const currentValue = heldGold * currentGoldPrice;
    const cost = heldGold * avgBuyPrice;
    const unrealizedPnl = currentValue - cost;
    return { heldGold, avgBuyPrice, currentValue, unrealizedPnl,
      unrealizedPct: cost ? unrealizedPnl / cost * 100 : 0 };
  }, [trades, currentGoldPrice]);

  async function handleAddTrade(e: React.FormEvent) {
    e.preventDefault();
    if (amount <= 0 || unitPrice <= 0) return;
    const next: GoldTrade = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10),
      type,
      amount: Math.floor(amount),
      unitPrice: Math.floor(unitPrice),
      memo: memo.trim(),
    };
    if (await save([next, ...trades])) setMemo("");
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(trades, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `albiongg-gold-portfolio-${region}-${new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setIoNotice("포트폴리오 JSON 파일을 내보냈습니다.");
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) {
          setIoNotice("올바른 JSON 배열 형식이 아닙니다.");
          return;
        }
        const valid = parsed.filter(
          (x): x is GoldTrade =>
            x &&
            typeof x.id === "string" &&
            (x.type === "buy" || x.type === "sell") &&
            typeof x.date === "string" && typeof x.memo === "string" &&
            Number.isSafeInteger(x.amount) && x.amount > 0 &&
            Number.isSafeInteger(x.unitPrice) && x.unitPrice > 0,
        );
        if (!valid.length || valid.length !== parsed.length || new Set(valid.map(t => t.id)).size !== valid.length) {
          setIoNotice("잘못되거나 중복된 거래가 있어 기존 내역을 유지합니다.");
          return;
        }
        if (trades.length && !window.confirm("선택한 서버의 거래 내역을 파일 내용으로 교체할까요?")) return;
        save(valid, `${valid.length}건의 골드 거래 기록을 불러왔습니다.`);
      } catch {
        setIoNotice("JSON 파일을 읽는 데 실패했습니다.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <section id="portfolio" className="panel-surface space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-100">
            <Wallet className="h-4 w-4 text-amberforge-400" />내 골드 포트폴리오
            (브라우저 자동 저장)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            매수·매도 내역을 기록하면 실시간 골드 시세 대비 평균 매수가와 평가
            손익을 자동으로 계산합니다.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={trades.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs text-slate-300 hover:border-amberforge-400 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            JSON 내보내기
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs text-slate-300 hover:border-amberforge-400"
          >
            <Upload className="h-3.5 w-3.5" />
            가져오기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />
        </div>
      </div>

      {!trades.length && legacy.length > 0 && <button type="button" className="text-sm text-amberforge-300"
        onClick={() => save(legacy, "이전 기록을 복사했습니다. 서버가 다른 거래는 확인해 주세요.")}>
        서버 구분이 없는 이전 기록 {legacy.length}건을 이 서버에 복사
      </button>}
      {ioNotice && (
        <p className="rounded-lg border border-amberforge-500/30 bg-amberforge-500/10 px-3 py-2 text-xs text-amberforge-300">
          {ioNotice}
        </p>
      )}

      {/* Portfolio Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-3.5">
          <p className="text-[11px] text-slate-400">총 보유 골드</p>
          <p className="mt-1 text-xl font-extrabold text-amberforge-300 tabular-nums">
            {summary.heldGold.toLocaleString("ko-KR")} G
          </p>
        </div>
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-3.5">
          <p className="text-[11px] text-slate-400">보유 평균 단가</p>
          <p className="mt-1 text-xl font-extrabold text-slate-100 tabular-nums">
            {summary.avgBuyPrice > 0
              ? `${Math.round(summary.avgBuyPrice).toLocaleString("ko-KR")} 실버`
              : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-3.5">
          <p className="text-[11px] text-slate-400">현재 평가 금액</p>
          <p className="mt-1 text-xl font-extrabold text-slate-100 tabular-nums">
            {summary.currentValue > 0
              ? `${Math.round(summary.currentValue).toLocaleString("ko-KR")} 실버`
              : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-3.5">
          <p className="text-[11px] text-slate-400">미실현 평가 손익</p>
          <p
            className={`mt-1 text-xl font-extrabold tabular-nums ${
              summary.unrealizedPnl >= 0 ? "text-jade-400" : "text-crimson-400"
            }`}
          >
            {currentGoldPrice > 0 && summary.heldGold > 0
              ? `${summary.unrealizedPnl >= 0 ? "+" : ""}${Math.round(summary.unrealizedPnl).toLocaleString("ko-KR")}`
              : "—"}
          </p>
          {currentGoldPrice > 0 && summary.heldGold > 0 && (
            <p
              className={`text-[11px] font-semibold tabular-nums ${
                summary.unrealizedPct >= 0
                  ? "text-jade-400"
                  : "text-crimson-400"
              }`}
            >
              {summary.unrealizedPct >= 0 ? "+" : ""}
              {summary.unrealizedPct.toFixed(2)}%
            </p>
          )}
        </div>
      </div>

      {/* Add Trade Form */}
      <form
        onSubmit={handleAddTrade}
        className="grid gap-2.5 rounded-xl border border-obsidian-800 bg-obsidian-950/70 p-3.5 sm:grid-cols-12"
      >
        <div className="flex gap-1.5 sm:col-span-2">
          <button
            type="button"
            onClick={() => setType("buy")}
            className={`flex-1 rounded-lg border py-2 text-xs font-bold ${
              type === "buy"
                ? "border-jade-400 bg-jade-500/20 text-jade-300"
                : "border-obsidian-700 bg-obsidian-900 text-slate-400"
            }`}
          >
            매수
          </button>
          <button
            type="button"
            onClick={() => setType("sell")}
            className={`flex-1 rounded-lg border py-2 text-xs font-bold ${
              type === "sell"
                ? "border-crimson-400 bg-crimson-500/20 text-crimson-300"
                : "border-obsidian-700 bg-obsidian-900 text-slate-400"
            }`}
          >
            매도
          </button>
        </div>

        <input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 1))}
          placeholder="골드 수량"
          aria-label="골드 수량"
          className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-xs text-slate-100 tabular-nums sm:col-span-2"
        />

        <input
          type="number"
          min={1}
          required
          value={unitPrice || ""}
          onChange={(e) =>
            setUnitPrice(Math.max(1, Number(e.target.value) || 1))
          }
          placeholder="1골드당 실버"
          aria-label="1골드당 실버 단가"
          className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-xs text-slate-100 tabular-nums sm:col-span-3"
        />

        <input
          type="text"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="메모 (예: 프리미엄용 분할 매수)"
          aria-label="거래 메모"
          className="rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-xs text-slate-100 sm:col-span-3"
        />

        <button
          type="submit"
          className="btn-forge inline-flex items-center justify-center gap-1 py-2 text-xs sm:col-span-2"
        >
          <Plus className="h-3.5 w-3.5" />
          거래 추가
        </button>
      </form>

      {/* Trade History */}
      {trades.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">
          아직 등록된 골드 거래 내역이 없습니다. 위 폼에서 첫 매수 기록을 추가해
          보세요.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-obsidian-700 text-slate-400">
                <th className="py-2 pr-3">날짜 (KST)</th>
                <th className="py-2 pr-3">구분</th>
                <th className="py-2 pr-3 text-right">수량</th>
                <th className="py-2 pr-3 text-right">단가</th>
                <th className="py-2 pr-3 text-right">총액</th>
                <th className="py-2 pr-3">메모</th>
                <th className="py-2 text-right">삭제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-obsidian-800 tabular-nums">
              {trades.map((t) => (
                <tr key={t.id} className="hover:bg-obsidian-900/50">
                  <td className="py-2.5 pr-3 text-slate-400">{t.date}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        t.type === "buy"
                          ? "bg-jade-500/20 text-jade-300"
                          : "bg-crimson-500/20 text-crimson-300"
                      }`}
                    >
                      {t.type === "buy" ? "매수" : "매도"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-bold text-slate-100">
                    {t.amount.toLocaleString("ko-KR")} G
                  </td>
                  <td className="py-2.5 pr-3 text-right text-slate-200">
                    {t.unitPrice.toLocaleString("ko-KR")}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-semibold text-amberforge-300">
                    {(t.amount * t.unitPrice).toLocaleString("ko-KR")} 실버
                  </td>
                  <td className="py-2.5 pr-3 text-slate-400">
                    {t.memo || "—"}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      aria-label="거래 삭제"
                      onClick={() =>
                        save(trades.filter(x => x.id !== t.id))
                      }
                      className="rounded p-1 text-slate-500 hover:bg-obsidian-800 hover:text-crimson-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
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
  const stale = Date.now() - Date.parse(latest.timestamp) > 7200000;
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
      <p className="text-xs text-slate-300">마지막 시세 · {new Date(latest.timestamp).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} (한국 시간)</p>
      {stale ? <p role="status" className="rounded-lg bg-amberforge-500/10 p-3 text-sm text-amberforge-300">
        2시간 이상 지난 시세입니다. 평가 손익은 마지막 가격 기준이며 매매 신호는 보류합니다.
      </p> : <div className={`rounded-xl border p-4 sm:p-5 ${signal.boxClass}`}>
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
      </div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4">
          <p className="text-xs text-slate-400">마지막 골드 시세 (1골드)</p>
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
          <p className="text-xs text-slate-400">
            프리미엄 30일 추정 (3,750골드)
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-100 tabular-nums">
            {Math.round((latest.price * 3750) / 1_000_000).toLocaleString(
              "ko-KR",
            )}
            M 실버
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

const TABS: Array<{
  id: EconomyTab;
  label: string;
  short: string;
  icon: typeof Calculator;
}> = [
  { id: "refine", short: "제련", label: "제련 계산기", icon: Calculator },
  { id: "craft", short: "제작", label: "제작 계산기", icon: Hammer },
  { id: "enchant", short: "인챈트", label: "인챈트 손익", icon: Sparkles },
  { id: "island", short: "섬 플래너", label: "섬 플래너", icon: Sprout },
  {
    id: "hideout",
    short: "은신처·도시",
    label: "은신처 RRR · 도시 보너스",
    icon: Shield,
  },
  { id:"trade", short:"무역", label:"도시 간 무역",icon:Globe2 },
  { id: "gold", short: "골드", label: "골드 · 포트폴리오", icon: TrendingUp },
];

export function MarketExplorer({
  initialRegion, initialItem,
}: {
  initialItem?:string;
  initialRegion: AlbionRegion;
}) {
  const [tab, setTab] = useState<EconomyTab>(initialItem?"trade":"refine");
  const [visited, setVisited] = useState<EconomyTab[]>([initialItem?"trade":"refine"]);
  const [region, setRegion] = useState<AlbionRegion>(initialRegion);
  usePageReturn("agg:market", { tab, region, visited }, saved => {
    setTab(saved.tab);
    setRegion(saved.region);
    setVisited(saved.visited);
  });
  const [gold, setGold] = useState<GoldPricePoint[] | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (tab !== "gold") return;
    const controller = new AbortController();
    async function loadGold() {
      try {
        const res = await fetch(`/api/market/gold?region=${region}&count=168`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (!controller.signal.aborted)
          setGold(
            json.ok && Array.isArray(json.data?.points) ? json.data.points : [],
          );
      } catch {
        if (!controller.signal.aborted) setGold([]);
      }
    }
    void loadGold();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadGold();
    }, 900000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [tab, region, retry]);

  return (
    <div className="market-tools space-y-4">
      <section className="frontier build-banner">
        <h1>경제·계산기</h1>
        <p className="text-sm text-slate-200">
          기본 단가는 예시입니다. 게임 내 거래소 가격으로 바꿔 계산하세요.
        </p>
      </section>
      <div id="market-tools" className="space-y-3">
        <nav
          aria-label="경제 도구"
          className="grid grid-cols-4 gap-1.5 sm:grid-cols-7"
        >
          {TABS.map(({ id, short, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={tab === id}
              onClick={() => {
                if (tab === id) return;
                if (id === "gold") setGold(null);
                if (!visited.includes(id)) setVisited([...visited, id]);
                setTab(id);
              }}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-950 text-xs font-bold text-slate-300 hover:border-amberforge-400/60 aria-pressed:border-amberforge-400 aria-pressed:bg-amberforge-400/15 aria-pressed:text-amberforge-300 lg:text-sm"
            >
              <Icon size={16} className="max-[360px]:hidden" />
              {short}
            </button>
          ))}
        </nav>
        {(tab === "gold" || tab==="trade") && (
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
                aria-pressed={region === id}
                onClick={() => {
                  if (region !== id) {
                    setGold(null);
                    setRegion(id);
                  }
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  region === id
                    ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                    : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                }`}
              >
                {label}
              </button>
            ))}
            {tab==="gold"&&<a
              className="ml-auto text-xs text-amberforge-300"
              href="#portfolio"
            >
              포트폴리오 ↓
            </a>}
          </div>
        )}
      </div>

      {visited.map((id) => (
        <div key={id} hidden={tab !== id}>
          {id==="trade"&&<Trade initial={initialItem??"T4_MAIN_SWORD"} region={region}/>}
          {id === "refine" && <RefiningCalculator />}
          {id === "craft" && <CraftingCalculator />}
          {id === "enchant" && <EnchantCalculator />}
          {id === "island" && <IslandPlanner />}
          {id === "hideout" && <HideoutBonusPanel />}
          {id === "gold" && (
            <div className="space-y-4">
              <section className="panel-surface p-5">
                {gold === null ? (
                  <p role="status">골드 시세 조회 중…</p>
                ) : gold.length < 2 ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    골드 시세를 불러오지 못했습니다.
                    <button
                      className="text-amberforge-300"
                      onClick={() => {
                        setGold(null);
                        setRetry((n) => n + 1);
                      }}
                    >
                      다시 조회
                    </button>
                  </div>
                ) : (
                  <GoldChart points={gold} />
                )}
              </section>
              <GoldPortfolio key={region} region={region} currentGoldPrice={gold && gold.length >= 2 ? gold.at(-1)!.price : 0} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
