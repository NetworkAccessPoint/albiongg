"use client";
import { useState,useEffect } from "react";
import type { ItemMarketSnapshot } from "@/lib/albion/market";
import { servers,type ServerKey } from "@/lib/albion/bonus-servers";

export function ItemQuotes({id,region}:{id:string;region:ServerKey}){
  const [data,set]=useState<ItemMarketSnapshot|null>();
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/market/prices?"+new URLSearchParams({region,item:id,quality:"1"}),{signal:controller.signal})
      .then(r=>r.json()).then(r=>{if(!controller.signal.aborted)set(r.data??null)})
      .catch(()=>{if(!controller.signal.aborted)set(null)});
    return ()=>controller.abort();
  },[region,id]);
  return <div className="space-y-2 border-t border-obsidian-700 pt-4">
    <h3 className="font-bold">{servers[region].label} 도시별 시세</h3>
    <p className="text-xs text-slate-400">일반 품질 · 최근 24시간 관측 주문 · 은화</p>
    {data?<table className="w-full text-right text-xs"><thead><tr><th className="text-left">도시</th><th>판매 최저</th><th>구매 최고</th></tr></thead>
    <tbody>{data.cities.map(c=><tr key={c.city} className="border-t border-obsidian-800"><th className="py-2 text-left">{c.cityKo}</th><td>{!c.sellStale&&c.sellPriceMin?c.sellPriceMin.toLocaleString():"—"}</td><td>{!c.buyStale&&c.buyPriceMax?c.buyPriceMax.toLocaleString():"—"}</td></tr>)}</tbody></table>:<p role="status">{data===null?"시세를 가져오지 못했습니다.":"시세 확인 중…"}</p>}
  </div>
}
