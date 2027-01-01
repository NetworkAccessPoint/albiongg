import {NoticeLinks} from "@/components/notice-links";
import Link from "next/link";
import {newsBoard} from "@/lib/albion/news-board";
export const dynamic="force-dynamic";
export const metadata={title:"패치·공략 센터 · AlbionGG"};
const tabs=["전체","공지","패치","밸런스","공략","공식 링크"];
export default async function Updates({searchParams}:{searchParams:Promise<{q?:string;kind?:string;page?:string}>}){
  const sp=await searchParams;
  const kind=tabs.find(k=>k===sp.kind)??"전체";
  const q=typeof sp.q==="string"?sp.q.trim().slice(0,80):"";
  const page=Math.max(1,Math.min(10000,Math.floor(Number(sp.page)||1)));
  const expanded=kind==="공식 링크";
  const showLinks=expanded||((kind==="전체"||kind==="공지")&&page===1);
  const {rows,pages}=expanded?{rows:[],pages:0}:await newsBoard(kind,q,page);
  const go=(p:number)=>"/updates?"+new URLSearchParams({kind,q,page:String(p)});
  return <div className="space-y-5">
    <section className="frontier build-banner"><p className="kicker">Field notes</p><h1>패치·공략 센터</h1><p className="text-sm text-slate-300">Steam · 공식 런처 15분마다 확인 · AI 번역과 알비온GG 공략 · 변경 수치는 각 발표일 기준입니다.</p></section>
    <div className="flex flex-wrap justify-between gap-3">
      <nav className="flex flex-wrap gap-1">{tabs.map(t=><a key={t} href={"/updates?kind="+t} aria-current={t===kind?"page":undefined} className="rounded-lg px-2.5 py-2 text-sm aria-current:bg-amberforge-400/10 aria-current:text-amberforge-300">{t}</a>)}</nav>
      <form className="flex min-w-0 grow gap-2 sm:max-w-md"><input type="hidden" name="kind" value={kind}/><input key={kind+q} name="q" type="search" placeholder="무기·스킬·본문 검색" aria-label="변경 이력 검색" maxLength={80} defaultValue={q} className="min-w-0 grow rounded border border-obsidian-700 bg-obsidian-950 px-3 text-sm"/><button className="btn-forge p-3 text-sm">검색</button></form>
    </div>
    {showLinks&&<NoticeLinks query={q} expanded={expanded} page={page}/>}
    {!expanded&&!rows.length&&<p>목록에 일치하는 번역·공략이 없습니다. <Link className="underline" href="/updates">전체 보기</Link></p>}
    <div className="grid gap-3 md:grid-cols-2">{rows.map(r=><article key={r.source||r.title} className="panel-surface flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between text-xs text-slate-400"><span className="badge-slate">{r.kind}{r.href.startsWith("/updates/")?" · AI 번역":""}</span><time>{r.date}</time></div>
      <h2 className="text-lg font-bold">{r.title}</h2><p className="grow whitespace-pre-line break-words text-sm leading-6 text-slate-300">{r.text.length>290?r.text.slice(0,290)+"…":r.text}</p>
      <footer className="flex flex-wrap justify-between gap-2 border-t border-obsidian-800 pt-2 text-sm">
        <Link prefetch={false} href={r.href} className="py-2 text-amberforge-300">{r.label}</Link>
        {"line" in r && typeof r.line === "string" && <Link prefetch={false} className="py-2 text-amberforge-300" href={"/builds?line="+encodeURIComponent(r.line)}>{r.line} 계열 가이드 빌드 →</Link>}
        {r.source&&<a className="py-2 underline" href={r.source} target="_blank" rel="noreferrer">공식 원문</a>}
      </footer>
    </article>)}</div>
    {pages>1&&<nav aria-label="소식 페이지" className="flex justify-center gap-5 text-sm">
      {page>1&&<Link href={go(page-1)}>이전</Link>}<span>{page} / {pages}</span>{page<pages&&<Link href={go(page+1)}>다음</Link>}
    </nav>}
    <a href="https://albiononline.com/news" target="_blank" rel="noreferrer" className="block py-3 text-sm text-amberforge-300">알비온 공식 뉴스 전체 보기 ↗</a>
  </div>
}
