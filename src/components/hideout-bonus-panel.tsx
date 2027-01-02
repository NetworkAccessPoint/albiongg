"use client";

import { CalculationSummary } from "./calculation-summary";

import { useMemo, useState } from "react";
import { MapPin, Search, Shield } from "lucide-react";

// Approximate Black Zone Hideout local production bonus by Zone Quality (1..6) + Power Level (1..9)
const ZONE_QUALITY_BONUS: Record<number, number> = {
  1: 1,
  2: 4,
  3: 7,
  4: 10,
  5: 13,
  6: 16,
};

const HO_POWER_BONUS: Record<number, number> = {
  1: 4,
  2: 7,
  3: 10,
  4: 13,
  5: 16,
  6: 19,
  7: 23,
  8: 27,
  9: 31,
};

interface CityBonusRow {
  city: string;
  refine: string;
  craft: string;
  farming: string;
}

const CITY_BONUSES: CityBonusRow[] = [
  {
    city: "테트포드 (Thetford)",
    refine: "광석 → 금속 주괴 (+40%)",
    craft: "메이스 · 자연 지팡이 · 화염 지팡이 · 가죽 갑옷 · 천 헬멧 (+15%)",
    farming: "양배추 · 비전 아가릭 · 개구리/돼지 (+10%)",
  },
  {
    city: "포트 스털링 (Fort Sterling)",
    refine: "원목 → 판자 (+40%)",
    craft: "해머 · 창 · 신성 지팡이 · 판금 헬멧 · 천 갑옷 (+15%)",
    farming: "순무 · 유령 버섯 · 양 (+10%)",
  },
  {
    city: "림허스트 (Lymhurst)",
    refine: "섬유 → 천 (+40%)",
    craft: "검 · 활 · 비전 지팡이 · 가죽 헬멧 · 가죽 신발 (+15%)",
    farming: "당근 · 호박 · 거위 (+10%)",
  },
  {
    city: "브리지워치 (Bridgewatch)",
    refine: "석재 → 석재 블록 (+40%)",
    craft: "석궁 · 단검 · 저주 지팡이 · 판금 갑옷 · 천 신발 (+15%)",
    farming: "콩 · 옥수수 · 염소 (+10%)",
  },
  {
    city: "마트록 (Martlock)",
    refine: "생가죽 → 가죽 (+40%)",
    craft: "도끼 · 쿼터스태프 · 냉기 지팡이 · 판금 신발 · 보조무기 (+15%)",
    farming: "밀 · 감자 · 소 (+10%)",
  },
  {
    city: "칼레온 (Caerleon)",
    refine: "없음 (암시장 직거래 특화)",
    craft: "채집 도구 · 요리(음식) · 전투 장갑 · 변신 지팡이 (+15%)",
    farming: "화염 뮬레인 · 늑대/그림자표범 사육 (+10%)",
  },
  {
    city: "브레실리엔 (Brecilien)",
    refine: "없음 (안개·아발론 거점)",
    craft: "망토 · 가방 · 물약(포션) (+15%)",
    farming: "여우장갑 · 용의 티즐 · 부엉이/요정 용 사육 (+10%)",
  },
];

function prodBonusToRrr(prodBonus: number): number {
  return Math.round((1 - 1 / (1 + prodBonus / 100)) * 1000) / 10;
}

export function HideoutBonusPanel() {
  const [zoneQuality, setZoneQuality] = useState(4);
  const [hoPower, setHoPower] = useState(5);
  const [zoneSpecialty, setZoneSpecialty] = useState(15);
  const [dailyBonus, setDailyBonus] = useState(0);
  const [citySearch, setCitySearch] = useState("");

  const hoCalc = useMemo(() => {
    const qBonus = ZONE_QUALITY_BONUS[zoneQuality] ?? 10;
    const pBonus = HO_POWER_BONUS[hoPower] ?? 16;
    const totalLocalBonus = qBonus + pBonus + zoneSpecialty + dailyBonus;
    const noFocusRrr = prodBonusToRrr(totalLocalBonus);
    const focusRrr = prodBonusToRrr(totalLocalBonus + 59);

    const royalBonusNoFocus = prodBonusToRrr(33 + dailyBonus); // 24.8%
    const royalBonusFocus = prodBonusToRrr(33 + 59 + dailyBonus); // 47.9%

    return {
      qBonus,
      pBonus,
      totalLocalBonus,
      noFocusRrr,
      focusRrr,
      diffNoFocus: Math.round((noFocusRrr - royalBonusNoFocus) * 10) / 10,
      diffFocus: Math.round((focusRrr - royalBonusFocus) * 10) / 10,
    };
  }, [zoneQuality, hoPower, zoneSpecialty, dailyBonus]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return CITY_BONUSES;
    return CITY_BONUSES.filter(
      (c) =>
        c.city.toLowerCase().includes(q) ||
        c.refine.toLowerCase().includes(q) ||
        c.craft.toLowerCase().includes(q) ||
        c.farming.toLowerCase().includes(q),
    );
  }, [citySearch]);

  return (
    <div className="space-y-6">
      <CalculationSummary label="반환율 · 일반 / 집중" value={`${hoCalc.noFocusRrr.toFixed(1)}% / ${hoCalc.focusRrr.toFixed(1)}%`} target="hideout-result" />
      {/* Black Zone HO RRR Calculator */}
      <section className="panel-surface space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-100">
              <Shield className="h-4 w-4 text-amberforge-400" />
              은신처 제작 반환율
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              지역 품질(Q1~Q6)과 은신처 파워 레벨(Lv.1~9)에 따른 현지 생산
              보너스와 최종 반환율(RRR)을 계산합니다.
            </p>
          </div>
          <a className="text-sm text-amberforge-300" href="#city-bonuses">도시별 보너스 ↓</a>
          <span className="badge-amber">
            총 현지 생산 보너스 +{hoCalc.totalLocalBonus}%
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">
                블랙존 지역 품질 (Quality) · +{hoCalc.qBonus}%
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setZoneQuality(q)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      zoneQuality === q
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                    }`}
                  >
                    Q{q}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">
                은신처 파워 레벨 (Power Level) · +{hoCalc.pBonus}%
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setHoPower(lv)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      hoPower === lv
                        ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                        : "border-obsidian-700 bg-obsidian-950 text-slate-300"
                    }`}
                  >
                    Lv.{lv}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">
                  지역 특화 제작 보너스 (%)
                </span>
                <select
                  value={zoneSpecialty}
                  onChange={(e) => setZoneSpecialty(Number(e.target.value))}
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
                >
                  <option value={0}>해당 없음 (0%)</option>
                  <option value={10}>일반 특화 (+10%)</option>
                  <option value={15}>주요 특화 (+15%)</option>
                  <option value={20}>최상급 특화 (+20%)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">일일 제작 보너스 (%p)</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={dailyBonus}
                  onChange={(e) =>
                    setDailyBonus(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100 tabular-nums"
                />
              </label>
            </div>
          </div>

          <div id="hideout-result" className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
            <div className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4">
              <p className="text-xs text-slate-400">은신처 집중 미사용 반환율</p>
              <p className="mt-1 text-3xl font-extrabold text-amberforge-300 tabular-nums">
                {hoCalc.noFocusRrr.toFixed(1)}%
              </p>
              <p
                className={`mt-2 text-xs font-semibold tabular-nums ${
                  hoCalc.diffNoFocus >= 0 ? "text-jade-400" : "text-crimson-400"
                }`}
              >
                왕실 보너스 도시(24.8%) 대비{" "}
                {hoCalc.diffNoFocus >= 0 ? "+" : ""}
                {hoCalc.diffNoFocus.toFixed(1)}%p
              </p>
            </div>

            <div className="rounded-xl border border-jade-500/35 bg-jade-500/10 p-4">
              <p className="text-xs text-slate-300">은신처 집중 사용 반환율</p>
              <p className="mt-1 text-3xl font-extrabold text-jade-400 tabular-nums">
                {hoCalc.focusRrr.toFixed(1)}%
              </p>
              <p
                className={`mt-2 text-xs font-semibold tabular-nums ${
                  hoCalc.diffFocus >= 0 ? "text-jade-300" : "text-crimson-400"
                }`}
              >
                왕실 보너스 도시(47.9%) 대비{" "}
                {hoCalc.diffFocus >= 0 ? "+" : ""}
                {hoCalc.diffFocus.toFixed(1)}%p
              </p>
            </div>

            <p className="sm:col-span-2 text-[11px] leading-relaxed text-slate-400">
              ※ 위 RRR 수치를 <strong>제작 계산기</strong>의 &quot;직접 입력&quot;
              모드에 붙여넣으면 은신처 기준 정확한 제작 순수익을 바로 계산할 수
              있습니다.
            </p>
          </div>
        </div>
      </section>

      {/* 7 Cities + Brecilien Cheatsheet */}
      <section id="city-bonuses" className="panel-surface space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-100">
              <MapPin className="h-4 w-4 text-amberforge-400" />
              도시별 생산 보너스
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              무기·방어구·자원·작물 이름으로 검색해 보너스 도시를 바로 찾으세요.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              placeholder="예: 도끼, 가죽, 포션, 당근"
              className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="market-table w-full text-left text-xs">
            <thead>
              <tr className="border-b border-obsidian-700 text-slate-400">
                <th className="py-2.5 pr-4">도시</th>
                <th className="py-2.5 pr-4">제련 보너스 (+40%)</th>
                <th className="py-2.5 pr-4">제작 보너스 (+15%)</th>
                <th className="py-2.5">농사 · 사육 보너스 (+10%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-obsidian-800">
              {filteredCities.map((row) => (
                <tr key={row.city} className="hover:bg-obsidian-900/50">
                  <td data-label="도시" className="py-3 pr-4 font-bold text-amberforge-300 whitespace-nowrap">
                    {row.city}
                  </td>
                  <td data-label="제련 보너스 (+40%)" className="py-3 pr-4 text-slate-200">{row.refine}</td>
                  <td data-label="제작 보너스 (+15%)" className="py-3 pr-4 text-slate-200">{row.craft}</td>
                  <td data-label="농사 · 사육 보너스 (+10%)" className="py-3 text-slate-300">{row.farming}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
