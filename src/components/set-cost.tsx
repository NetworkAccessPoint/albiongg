"use client";
import {useState} from "react";
import {servers,type ServerKey} from "@/lib/albion/bonus-servers";
import powers from "@/lib/albion/ip.json";
import {CITY_LABELS_KO} from "@/lib/albion/market";
import type { SlotKey } from "./build-builder";

export function SetCost({ids,initialRegion}:{ids:Record<SlotKey,string>;initialRegion:ServerKey}){
  const [city,setCity]=useState("Bridgewatch");
  const [region,setRegion]=useState(initialRegion);
  const [count,setCount]=useState(1);
  const [quote,setQuote]=useState<{key:string;prices:Record<string,number>}>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const items=Object.values(ids).filter(Boolean);
  const key=new URLSearchParams({region,city,items:items.join(",")}).toString();
  const prices=quote?.key===key?quote.prices:undefined;
  const values=[ids.w,ids.w.includes("_2H_")?ids.w:ids.o,ids.a,ids.h,ids.s,ids.c].filter(Boolean).map(id=>{
    const [base,e]=id.split("@");
    return (powers as Record<string,number[]>)[base]?.[Number(e??0)];
  });
  const ip=values.length&&values.every(Boolean)?Math.round(values.reduce((a,b)=>a+b,0)/values.length):null;
  const missing=items.filter(id=>!prices?.[id]);
  const cost=items.reduce((a,id)=>a+(prices?.[id]??0),0);
  const current={ip,cost:prices&&!missing.length?cost:null,city,region,items};
  const [base,save]=useState<typeof current>();
  async function load(){
    setBusy(true);setError(false);setQuote(undefined);
    try{
      const res=await fetch("/api/market/set?"+key);
      const data=await res.json();
      if(!data.prices)throw Error();
      setQuote({key,prices:data.prices});
    }catch{setError(true)}finally{setBusy(false)}
  }
  return <section className="panel-surface space-y-3 p-4 text-sm">
    <h2 className="font-bold text-amberforge-300">세트 비교 · 예상 IP {ip??"—"}</h2>
    <p className="text-xs text-slate-400">착용 부위 기본 IP 평균 · 양손은 2칸 · 숙련도 제외 · 일반 품질 24시간 내 판매가 · 음식과 물약 각 1개 기준</p>
    <div className="flex flex-wrap gap-2">
      <select className="rounded bg-obsidian-950 p-2" aria-label="구매 서버" value={region} onChange={e=>setRegion(e.target.value as ServerKey)}>{Object.entries(servers).map(([k,s])=><option key={k} value={k}>{s.label}</option>)}</select>
      <select className="rounded bg-obsidian-950 p-2" aria-label="구매 도시" value={city} onChange={e=>setCity(e.target.value)}>{Object.entries(CITY_LABELS_KO).filter(([k])=>k!=="Black Market").map(([k,s])=><option key={k} value={k}>{s}</option>)}</select>
      <select className="rounded bg-obsidian-950 p-2" aria-label="재구매 세트 수" value={count} onChange={e=>setCount(Number(e.target.value))}>{[1,5,10].map(n=><option key={n} value={n}>{n}세트</option>)}</select>
    </div>
    <div className="flex flex-wrap gap-3"><button className="btn-forge p-2" disabled={busy||!items.length} onClick={load}>{busy?"조회 중…":"세트 시세 조회"}</button>
      <button className="p-2 underline" disabled={!items.length} onClick={()=>save(current)}>비교 기준 저장</button></div>
    {error&&<p role="alert">시세를 조회할 수 없습니다.</p>}
    {prices&&<><p>{missing.length?"확인된 부위만 합산 · ":""}{count}세트 · {cost?(cost*count).toLocaleString("ko-KR")+" 은화":"가격 미확인"}</p>
      {missing.length>0&&<p className="break-all text-xs text-amberforge-300">시세 없음 · {missing.join(", ")}</p>}</>}
    {base&&<div className="space-y-1 break-all text-xs"><p>기준 · {base.items.join(", ")}</p>
      <p>IP 차이 {ip!==null&&base.ip!==null?ip-base.ip:"—"} · 1세트 비용 차이 {base.city===city&&base.region===region&&base.cost!==null&&current.cost!==null?(current.cost-base.cost).toLocaleString()+" 은화":"같은 도시에서 전체 시세 필요"}</p>
      <button className="py-2 underline" onClick={()=>save(undefined)}>비교 종료</button></div>}
  </section>
}
