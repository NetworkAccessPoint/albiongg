import {z} from "zod";

export type NoticeLink={
  url:string; title:string; english:string; date?:string; summary?:string; referencedAt?:number;
};
const thread=/^https:\/\/forum\.albiononline\.com\/index\.php\/Thread\/([1-9]\d{0,11})(?:-[^/?#\s]+)?\/?(?:\?[^#\s]*)?(?:#\S*)?$/;
const news=/^https:\/\/albiononline\.com\/news\/([a-z0-9-]{1,160})\/?(?:\?[^#\s]*)?$/i;
export function canonical(url:string){
  const id=thread.exec(url)?.[1];
  if(id)return "https://forum.albiononline.com/index.php/Thread/"+id;
  const slug=news.exec(url)?.[1];
  if(slug)return "https://albiononline.com/news/"+slug;
  throw Error("Not a supported official article");
}
export const linkKey=(url:string)=>"notice:"+canonical(url);
export const isForum=(url:string)=>thread.test(url);
export const normalizeTitle=(title:string)=>title.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");

function text(value:string){
  return value.replace(/<[^>]*>/g," ").replace(/\[\/?(?:b|i|u)\]/gi,"")
    .replace(/&amp;/g,"&").replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"')
    .replace(/\s+/g," ").trim().slice(0,240);
}

function tiles(html:string){
  const map=new Map<string,string>();
  for(const m of html.matchAll(/<a\b[^>]*?\bhref=["'](https:\/\/albiononline\.com\/news\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
    if(!news.test(m[1])||!m[2].includes("tile-headline"))continue;
    const title=text(m[2]);
    if(title)map.set(canonical(m[1]),title);
  }
  return map;
}
export function launcherLinks(ko:string,en:string){
  const names=tiles(en);
  return [...tiles(ko)].map(([url,title])=>({url,title,english:names.get(url)??""}));
}
const topics:Record<string,string>={
  "Guild Gameplay":"길드 콘텐츠","Combat Balance":"전투 밸런스",
  "Performance Update":"게임 성능 개선","Season Changes":"시즌 변경 사항",
  "Ancient Lands Changes":"고대의 땅 변경 사항","Key Dates":"주요 일정"
};
export function forumLinks(input:unknown){
  const feed=z.object({appnews:z.object({appid:z.literal(761890),newsitems:z.array(z.unknown())})}).parse(input);
  const links=new Map<string,NoticeLink>();
  for(const row of feed.appnews.newsitems){
    const parsed=z.object({appid:z.literal(761890),feedname:z.literal("steam_community_announcements"),
      contents:z.string().max(180000),title:z.string(),date:z.number().positive()}).safeParse(row);
    if(!parsed.success||parsed.data.date*1000>Date.now())continue;
    const {contents,title}=parsed.data;
    for(const m of contents.matchAll(/\[url=(https:\/\/forum\.albiononline\.com\/index\.php\/Thread\/[^\]\s]+)\]/gi)){
      if(!thread.test(m[1]))continue;
      const url=canonical(m[1]);
      if(links.has(url))continue;
      const section=[...contents.slice(0,m.index).matchAll(/\[h[1-4]\]([^\[]+)\[\/h[1-4]\]/gi)].at(-1)?.[1];
      const english=text(section||title);
      const season=/Season (\d+)/i.exec(title+" "+english);
      const label=season?"시즌 "+season[1]+" 일정":Object.hasOwn(topics,english)?topics[english]:"개발진 공지 · "+english;
      links.set(url,{url,title:label,english,referencedAt:parsed.data.date});
    }
  }
  return [...links.values()];
}

function noticeTime(row:NoticeLink & {seen:string}){
  if(row.date)return Date.parse(row.date);
  return row.referencedAt?row.referencedAt*1000:Date.parse(row.seen);
}
export function noticeOrder(a:NoticeLink & {seen:string},b:NoticeLink & {seen:string}){
  return noticeTime(b)-noticeTime(a)||a.url.localeCompare(b.url);
}

const korean=z.string().trim().regex(/[가-힣]/).refine(t=>!/(https?:|www\.|[<>])/i.test(t));
const linkInput=z.object({
  url:z.string().max(700).transform(canonical),title:z.string().max(140).pipe(korean),
  english:z.string().trim().min(3).max(300),summary:z.string().min(12).max(550).pipe(korean),
  date:z.string().date().refine(d=>Date.parse(d)<=Date.now()+9*3600000)
}).strict();
export function verifiedLink(value:unknown){return linkInput.parse(value)}
