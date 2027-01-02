"use client";

import Link from "next/link";
import { useState } from "react";
import type { MetaBuildsPayload } from "@/lib/albion/meta-builds";

const date = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
function change(value: number | null) {
  if (value === null) return "—";
  return (value > 0 ? "+" : "") + value.toFixed(1) + "%p";
}

export function MetaGearStats({ data }: { data: MetaBuildsPayload }) {
  const [slot, setSlot] = useState("주무기");
  const [sort, setSort] = useState("usage");
  const { periods, gearStats } = data;
  const rows = gearStats.filter(row => row.slot === slot);
  if (sort === "change") rows.sort((a,b) => (b.pickChange ?? -101) - (a.pickChange ?? -101));
  if (sort === "kills") rows.sort((a,b) => Number(b.matches >= 10) - Number(a.matches >= 10) || b.winRate - a.winRate);

  return <details className="panel-surface p-4 text-xs">
    <summary className="cursor-pointer text-sm font-bold text-amberforge-300">장비별 사용률 · 킬 비율 · 메타 변화</summary>
    <div className="mt-3 space-y-3">
      <p className="leading-5 text-slate-300">선택한 서버·교전 규모·IP 기준으로 검색과 무기 계열 필터 적용 전의 장착 기록을 집계합니다. 티어와 인챈트를 합산하며 사용률은 빈 슬롯도 포함한 전체 표본 중 착용 비중입니다.</p>
      <p className="leading-5 text-slate-400">
        {date.format(new Date(periods.start))} ~ {date.format(new Date(periods.end))} KST · {date.format(new Date(periods.split))} 기준 전반 {periods.previous.toLocaleString("ko-KR")}건 → 후반 {periods.recent.toLocaleString("ko-KR")}건.
        변화는 후반에서 전반을 뺀 값입니다. 어느 한쪽이라도 장착 기록이 10건 미만이면 — 로 표시합니다.
      </p>
      <div className="flex flex-wrap gap-2">
        <select aria-label="장비 부위" className="rounded bg-obsidian-950 p-2" value={slot} onChange={e=>setSlot(e.target.value)}>
          {["주무기","보조무기","머리","갑옷","신발","망토"].map(name=><option key={name}>{name}</option>)}
        </select>
        <select aria-label="장비 정렬" className="rounded bg-obsidian-950 p-2" value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="usage">사용률순</option><option value="kills">킬 비율순</option><option value="change">사용률 상승순</option>
        </select>
      </div>
      <div className="max-h-96 overflow-auto">
        <table className="w-full text-right tabular-nums">
          <thead className="sticky top-0 bg-obsidian-950 text-slate-400"><tr>
            <th className="py-2 text-left">장비</th><th>표본<br/>전반→후반</th><th>사용률<br/>변화</th><th>킬 비율<br/>변화</th>
          </tr></thead>
          <tbody>{rows.map(row=><tr key={row.code} className="border-t border-obsidian-800">
            <th className="max-w-28 break-words py-2 pr-1 text-left font-medium">
              <Link className="text-amberforge-300 hover:underline" prefetch={false} href={"/items?id="+encodeURIComponent("T6_"+row.code)}>{row.label}</Link>
              {row.matches<10 && <span className="block text-slate-400">표본 부족</span>}
            </th>
            <td>{row.matches}<br/><span className="text-slate-400">{row.previous}→{row.recent}</span></td>
            <td>{row.pickRate.toFixed(1)}%<br/><span className="text-slate-400">{change(row.pickChange)}</span></td>
            <td>{row.winRate.toFixed(1)}%<br/><span className="text-slate-400">{change(row.winChange)}</span></td>
          </tr>)}</tbody>
        </table>
        {!rows.length && <p className="py-3 text-slate-400">이 부위의 장착 기록이 없습니다.</p>}
      </div>
    </div>
  </details>;
}
