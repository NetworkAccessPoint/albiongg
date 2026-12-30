import {createHash} from "node:crypto";
import {z} from "zod";

export const feedUrl="https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=761890&count=80&maxlength=0&feeds=steam_community_announcements";
export const original=(id:string)=>"https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/"+id;
const article=z.object({
  appid:z.literal(761890),feedname:z.literal("steam_community_announcements"),
  gid:z.string().regex(/^\d{1,22}$/),date:z.number().int().positive(),
  title:z.string().trim().min(1).max(500),contents:z.string().max(180000)
});

function plain(text:string){
  return text.replace(/\[(img|previewyoutube|youtube)[^\]]*\][\s\S]*?\[\/\1\]/gi," ")
    .replace(/\[\/?(?:h[1-6]|list|olist|quote|\*|p|br|tr|hr)(?:=[^\]]*)?\]/gi,"\n")
    .replace(/\[\/?(?:b|i|u|url|strike|table|td|th|spoiler|code|color|img)(?:[= ][^\]]*)?\]/gi,"")
    .replace(/https?:\/\/\S+/gi,"").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"')
    .split("\n").map(line=>line.replace(/\s+/g," ").trim()).filter(Boolean).join("\n");
}

export function parseNews(input:unknown,now=Date.now()){
  const feed=z.object({appnews:z.object({appid:z.literal(761890),newsitems:z.array(z.unknown())})}).parse(input);
  const seen=new Set<string>();
  const rows=feed.appnews.newsitems.flatMap(value=>{
    const parsed=article.safeParse(value);
    if(!parsed.success)return [];
    const {gid:id,date,title,contents}=parsed.data;
    const body=plain(contents);
    if(!body||date*1000>now||seen.has(id))return [];
    seen.add(id);
    const kind=/\b(changelog|patch(?:es)?|hotfix(?:es)?|combat balance changes|update notes)\b/i.test(title)?"패치":"공지";
    const hash=createHash("sha256").update(JSON.stringify([title,body,date])).digest("hex");
    return [{id,kind,title,body,hash,publishedAt:new Date(date*1000)}];
  });
  if(!rows.length)throw Error("No official news");
  return rows.sort((a,b)=>+b.publishedAt-+a.publishedAt);
}

export type OfficialArticle=ReturnType<typeof parseNews>[number];
const korean=z.string().trim().regex(/[가-힣]/).refine(s=>!/(?:https?:\/\/|www\.|<\/?[a-z]|\[url)/i.test(s));
const translation=z.object({title:z.string().max(180).pipe(korean),summary:z.string().min(10).max(650).pipe(korean),body:z.string().max(16000).pipe(korean)});
type Translation=z.infer<typeof translation>;

function numbers(text:string){
  return (text.replace(/(\d),(?=\d{3}\b)/g,"$1").match(/\d+(?:\.\d+)?/g)??[]).sort().join("|");
}
export function validatePart(chunk:string,value:unknown){
  const result=translation.parse(value);
  if(result.body.length<chunk.length*0.23)throw new Error("Short translation");
  if(numbers(result.body)!==numbers(chunk)){
    const reported=numbers(result.body).split("|");
    const missing=numbers(chunk).split("|").filter(n=>{
      const pos=reported.indexOf(n);
      if(pos<0)return true;
      reported.splice(pos,1);
      return false;
    });
    console.error("Numeric mismatch",missing.slice(0,6),reported.slice(0,6));
    throw new Error("Numeric mismatch");
  }
  return result;
}
export async function translateNews(item:OfficialArticle,request:(title:string,chunk:string)=>Promise<unknown>){
  let rest=item.body;
  const parts:Translation[]=[];
  while(rest){
    const end=rest.length>3600?rest.lastIndexOf("\n",3600):rest.length;
    const chunk=rest.slice(0,end>100||end===rest.length?end:3600);
    rest=rest.slice(chunk.length).trimStart();
    const result=validatePart(chunk,await request(item.title,chunk));
    parts.push(result);
  }
  return {title:parts[0].title,summary:parts.map(p=>p.summary).join("\n"),body:parts.map(p=>p.body).join("\n\n")};
}

export async function publishNews(rows:OfficialArticle[],known:Map<string,string>,
  translate:(item:OfficialArticle)=>Promise<Translation>,
  write:(item:OfficialArticle,result:Translation)=>Promise<void>){
  const pending=rows.filter(item=>known.get(item.id)!==item.hash);
  let failed=0;
  for(const item of pending.slice(0,4)){
    try{
      const result=await translate(item);
      await write(item,result);
      console.log("Processed",item.id,item.kind);
    }catch(error){
      failed++;
      console.error("Unpublished",item.id,error instanceof Error?error.name:"Error");
    }
  }
  if(failed)throw Error("Some articles need retry");
  return pending.slice(0,4).length;
}
