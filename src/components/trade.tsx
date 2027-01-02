"use client";
import {useState} from "react";
import {CITY_LABELS_KO,type CityPriceQuote} from "@/lib/albion/market";
import index from "@/lib/albion/gear-index.json";
import type {ServerKey} from "@/lib/albion/bonus-servers";
const names:Record<string,string>={...index,ORE:"광석",WOOD:"목재",HIDE:"생가죽",FIBER:"섬유",ROCK:"석재",METALBAR:"주괴",PLANKS:"판자",LEATHER:"가죽",CLOTH:"천",STONEBLOCK:"석재 블록"};
export function Trade({region,initial}:{region:ServerKey;initial:string}){
  const [item,choose]=useState(initial);
  const [from,start]=useState("Bridgewatch");
  const [to,end]=useState("Martlock");
  const [qty,count]=useState(1);
  const [tax,rate]=useState(4);
  const [cost,fee]=useState(0);
  const [busy,wait]=useState(false);
  const [result,set]=useState<{key:string;cities:CityPriceQuote[];history:{date:string;price:number}[]}>();
  const id=item.trim().toUpperCase();
  const key=new URLSearchParams({item:id,city:to,region}).toString();
  const data=result?.key===key?result:undefined;
  const origin=data?.cities.find(c=>c.city===from&&!c.sellStale)?.sellPriceMin;
  const dest=data?.cities.find(c=>c.city===to&&!c.buyStale)?.buyPriceMax;
  const valid=from!==to&&/^[T][1-8]_[A-Z0-9_]{1,65}(@[1-4])?$/.test(id);
  async function load(){
    wait(true);set(undefined);
    try{
      const json=await fetch("/api/market/trade?"+key).then(r=>r.json());
      set({key,cities:json.cities??[],history:json.history??[]});
    }catch{set({key,cities:[],history:[]})}finally{wait(false)}
  }
  const field="mt-1 w-full rounded border border-obsidian-700 bg-obsidian-950 p-2";
  return <section className="panel-surface space-y-4 p-4 text-sm">
    <h2 className="font-bold text-amberforge-300">도시 간 무역 · 일반 품질</h2>
    <p className="text-xs text-slate-400">출발지 판매 최저가로 구매하고 도착지 구매 최고가에 즉시 판매하는 가정입니다. 주문량과 운송 위험은 별도로 확인하세요.</p>
    <label className="block">품목 코드 · 한글로 목록 검색
      <input aria-label="무역 품목" list="trade-items" className={field} value={item} onChange={e=>choose(e.target.value)}/>
      <datalist id="trade-items">{Object.entries(names).flatMap(([code,label])=>[4,5,6,7,8].map(t=><option key={t+code} value={"T"+t+"_"+code}>{label} T{t}</option>))}</datalist>
    </label>
    <div className="grid grid-cols-2 gap-2">{[from,to].map((v,i)=><label key={i}>{i?"도착 도시":"출발 도시"}<select className={field} value={v} onChange={e=>(i?end:start)(e.target.value)}>{Object.entries(CITY_LABELS_KO).filter(([k])=>i||k!=="Black Market").map(([k,s])=><option key={k} value={k}>{s}</option>)}</select></label>)}</div>
    <button className="btn-forge p-3" disabled={!valid||busy} onClick={load}>{busy?"조회 중…":"무역 시세 조회"}</button>
    {!valid&&<p role="alert">품목 코드를 선택하고 서로 다른 도시를 지정하세요.</p>}
    <div className="grid grid-cols-3 gap-2">{(["무역 수량","판매 세율 (%)","총 운송비"]).map((label,i)=><label key={label}>{label}<input className={field} type="number" min={i?0:1} max={[1000000,100,1e12][i]} value={[qty,tax,cost][i]} onChange={e=>[count,rate,fee][i](Math.min([1e6,100,1e12][i],Math.max(i?0:1,Math.floor(Number(e.target.value)))))}/></label>)}</div>
    {valid&&data&&<div className="space-y-3" aria-live="polite">
      <p>매입 {origin?.toLocaleString()||"—"} · 매도 {dest?.toLocaleString()||"—"} 은화</p>
      <strong className="block text-lg text-amberforge-300">{origin&&dest?"예상 순이익 "+(Math.floor(dest*qty*(1-tax/100))-origin*qty-cost).toLocaleString("ko-KR")+" 은화":"24시간 내 주문 정보 부족"}</strong>
      <h3>{CITY_LABELS_KO[to]} 일평균 거래가 · 최근 30일 중 최대 7일 (UTC)</h3>
      {data.history.length?data.history.map(p=><div key={p.date} className="flex items-center gap-2 text-xs"><span>{p.date}</span><div className="grow"><div className="h-2 rounded bg-amberforge-400" style={{width:100*p.price/Math.max(...data.history.map(x=>x.price))+"%"}}/></div><b>{p.price.toLocaleString("ko-KR")}</b></div>):<p>거래 이력 없음</p>}
    </div>}
  </section>
}
