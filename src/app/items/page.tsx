import Link from "next/link";
import Image from "next/image";
import data from "@/lib/albion/equipment.json";
import { itemSearchText } from "@/lib/albion/item-search";
import { servers } from "@/lib/albion/bonus-servers";
import { ItemQuotes } from "@/components/item-quotes";

export const metadata={title:"아이템 도감 · AlbionGG"};
export default async function Items({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const sp=await searchParams;
  const q=typeof sp.q==="string"?sp.q.trim().slice(0,64):"";
  const tier=/^[4-8]$/.test(String(sp.tier))?String(sp.tier):"4";
  const region=sp.region==="americas"||sp.region==="europe"?sp.region:"asia";
  const normalize=(v:string)=>v.toLowerCase().replaceAll(" ","");
  const results=data.rows.filter(r=>r.id.startsWith("T"+tier+"_")&&normalize(r.id+r.name+itemSearchText(r.name.split(" ").slice(1).join(" "))).includes(normalize(q)));
  const item=data.rows.find(r=>r.id===sp.id);
  const size=24;
  const pages=Math.max(1,Math.ceil(results.length/size));
  const page=Math.min(pages,Math.max(1,Math.floor(Number(sp.page)||1)));
  const href=(id:string,p=page)=>"/items?"+new URLSearchParams({q,tier:id?id[1]:tier,region,page:String(p),id});
  return <div className="space-y-5">
    <section className="frontier build-banner"><p className="kicker">Equipment</p><h1>아이템 도감</h1>
    <p className="text-sm text-slate-300">T4–T8 장비 · 기본 품질 · {data.rows.length.toLocaleString("ko-KR")}개 기록</p></section>
    <form key={tier+region+q} className="panel-surface flex flex-wrap gap-2 p-3 text-sm">
      <input type="search" className="min-w-0 grow rounded bg-obsidian-950 p-2" name="q" defaultValue={q} placeholder="장비 이름 또는 코드" aria-label="장비 이름" maxLength={64}/>
      <select className="rounded bg-obsidian-950 p-2" aria-label="티어" name="tier" defaultValue={tier}>{[4,5,6,7,8].map(t=><option key={t} value={t}>T{t}</option>)}</select>
      <select className="rounded bg-obsidian-950 p-2" aria-label="시세 서버" name="region" defaultValue={region}>{Object.entries(servers).map(([r,v])=><option key={r} value={r}>{v.label}</option>)}</select>
      <button className="btn-forge px-4 py-2">찾기</button>
    </form>
    {sp.id&&!item&&<p role="alert">등록되지 않은 장비입니다.</p>}
    {item&&<section className="panel-surface space-y-4 p-4 text-sm">
      <div className="flex items-center gap-3"><Image unoptimized alt="" width={64} height={64} src={"https://render.albiononline.com/v1/item/"+item.id+".png?size=96"}/>
      <div><h2 className="text-lg font-bold text-amberforge-300">{item.name}</h2><p>기본 IP {item.ip[0]} · {item.id.slice(0,2)}</p></div></div>
      <div className="flex flex-wrap gap-2">{[4,5,6,7,8].map(t=>"T"+t+item.id.slice(2)).filter(id=>data.rows.some(r=>r.id===id)).map(id=><Link key={id} href={href(id)} className="badge-slate p-2 aria-current:text-amberforge-300" aria-current={id===item.id?"page":undefined}>{id.slice(0,2)}</Link>)}</div>
      <div className="flex flex-wrap gap-3">{Object.entries(item.stats).map(([k,v])=><span key={k}>{k} <b>{v}</b></span>)}</div>
      <h3 className="font-bold">선택 가능 스킬</h3><div className="flex flex-wrap gap-2">{item.skills.length?item.skills.map((s,i)=><span key={i} className="badge-slate">{s}</span>):"등록 정보 없음"}</div>
      <h3 className="font-bold">제작 재료</h3>{item.recipes.length?item.recipes.map((r,i)=><p key={i}>{i>0?"또는 ":""}{r}</p>):"제작 정보 없음"}
      <Link className="btn-forge inline-flex p-3" href={"/builder?"+new URLSearchParams({[item.slot]:item.id,title:item.name,region})}>빌더에서 장착</Link>
      <div className="flex gap-3">{Object.entries(servers).map(([r,v])=><Link key={r} className="py-2 aria-current:text-amberforge-300" aria-current={region===r?"page":undefined} href={href(item.id).replace("region="+region,"region="+r)}>{v.label}</Link>)}</div>
      <Link className="block py-2 text-amberforge-300" href={"/market?"+new URLSearchParams({item:item.id,region})}>도시 간 무역과 거래 이력 →</Link>
      <ItemQuotes key={item.id+region} id={item.id} region={region}/>
    </section>}
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{results.slice((page-1)*size,page*size).map(r=><Link prefetch={false} className="panel-surface flex items-center gap-2 p-2 text-sm hover:text-amberforge-300" href={href(r.id)} key={r.id}><Image unoptimized width={44} height={44} alt="" src={"https://render.albiononline.com/v1/item/"+r.id+".png?size=64"}/>{r.name}</Link>)}</div>
    {!results.length&&<p>해당 티어에 일치하는 장비가 없습니다.</p>}
    <nav className="flex items-center justify-center gap-5">{page>1&&<Link href={href("",page-1)}>이전</Link>}{page} / {pages}{page<pages&&<Link href={href("",page+1)}>다음</Link>}</nav>
    <p className="text-xs text-slate-400">ao-data/ao-bin-dumps · {data.revision.slice(0,8)} · 원본 기본 수치로 숙련도와 장착 효과에 따라 달라집니다.</p>
  </div>;
}
