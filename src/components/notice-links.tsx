import Link from "next/link";
import {isForum} from "@/lib/albion/official-links";
import {noticeList} from "@/lib/albion/notice-store";

export async function NoticeLinks({query,expanded,page}:{query:string;expanded:boolean;page:number}){
  const entries=await noticeList(query);
  const visible=expanded?entries.slice((page-1)*12,page*12):entries.slice(0,4);
  const href=(p:number)=>"/updates?"+new URLSearchParams({kind:"공식 링크",q:query,page:String(p)});
  if(!expanded&&!entries.length)return null;
  return <section className="panel-surface space-y-3 p-4" aria-label="공식 홈페이지와 포럼">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold text-amberforge-300">공식 홈페이지 · 포럼</h2>
      {!expanded&&<Link href={href(1)} className="py-2 text-sm underline">링크 전체 보기 ({entries.length})</Link>}
    </div>
    <p className="text-xs leading-5 text-slate-400">런처와 공식 발표에서 확인한 링크 및 공개 검색으로 확인한 소식입니다. 포럼 링크는 관련 주제로 표시하며, 본문을 확인한 글에만 요약을 붙입니다.</p>
    {!visible.length&&<p>일치하는 소식이 없습니다.</p>}
    <div className="grid gap-x-5 sm:grid-cols-2">{visible.map(item=><article key={item.url} className="min-w-0 space-y-1 border-t border-obsidian-700 py-3">
      <span className="text-xs text-slate-400">{isForum(item.url)?"공식 포럼":"공식 홈페이지"} · {item.date?item.date+" 게시":item.referencedAt?new Date(item.referencedAt*1000).toISOString().slice(0,10)+" 발표에서 소개":"원문 링크"}</span>
      <a target="_blank" rel="noreferrer" href={item.url} className="block break-words py-1 text-sm font-bold hover:text-amberforge-300">{item.title} ↗</a>
      {item.summary&&<p className="break-words text-sm leading-6 text-slate-300"><span className="text-xs text-amberforge-300">AI 요약 · </span>{item.summary}</p>}
    </article>)}</div>
    {expanded&&entries.length>12&&<nav className="flex justify-center gap-5 text-sm">
      {page>1&&<Link href={href(page-1)}>이전</Link>}{page} / {Math.ceil(entries.length/12)}{page*12<entries.length&&<Link href={href(page+1)}>다음</Link>}
    </nav>}
  </section>
}
