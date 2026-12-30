import {prisma} from "../db";
import {canonical,linkKey,normalizeTitle,type NoticeLink} from "./official-links";
import {updates} from "./updates";

const category="notice-link";
type Entry=NoticeLink & {steam?:string};
export async function storeLinks(items:NoticeLink[],steam=new Map<string,string>()){
  const existing=await prisma.apiCache.findMany({where:{category},select:{key:true,payload:true}});
  const known=new Map(existing.map(r=>[r.key,r.payload as Entry]));
  const incoming=new Map(items.map(item=>[linkKey(item.url),item]));
  let changed=0;
  for(const key of new Set([...incoming.keys(),...known.keys()])){
    const prior=known.get(key);
    const item=incoming.get(key);
    const entry=item?.summary?item:prior?.summary?prior:item??prior;
    if(!entry)continue;
    const gid=steam.get(normalizeTitle(entry.english))??prior?.steam;
    const payload={...entry,...(gid?{steam:gid}:{})};
    if(prior&&Object.entries(payload).every(([k,v])=>prior[k as keyof Entry]===v))continue;
    const data={payload,expiresAt:new Date(Date.now()+365*86400000)};
    await prisma.apiCache.upsert({where:{key},create:{key,category,...data},update:data});
    changed++;
  }
  return changed;
}
export async function noticeList(query:string){
  const saved=await prisma.apiCache.findMany({where:{category,expiresAt:{gt:new Date()}},
    orderBy:{createdAt:"desc"},select:{payload:true,createdAt:true}});
  const entries=saved.map(r=>({...r.payload as Entry,seen:r.createdAt.toISOString()}));
  const ids=entries.flatMap(r=>r.steam?[r.steam]:[]);
  const translated=await prisma.officialPost.findMany({where:{id:{in:ids}},select:{id:true}});
  const idsWithText=new Set(translated.map(r=>r.id));
  const manual=new Set(updates.flatMap(r=>r.source?[canonical(r.source)]:[]));
  return entries.filter(r=>!manual.has(r.url)&&(!r.steam||!idsWithText.has(r.steam))&&
    (r.title+" "+r.english+" "+(r.summary??"")).toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>(b.date??b.seen).localeCompare(a.date??a.seen));
}
