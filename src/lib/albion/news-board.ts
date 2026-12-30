import {prisma} from "../db";
import {original} from "./official-news";
import {updates} from "./updates";

export async function newsBoard(kind:string,q:string,page:number){
  const size=12;
  const where={
    ...(kind==="전체"?{}:{kind}),
    ...(q?{OR:["title","summary","body"].map(key=>({[key]:{contains:q.replace(/[\\%_]/g,"\\$&"),mode:"insensitive"}}))}:{})
  };
  const manual=updates.filter(r=>(kind==="전체"||r.kind===kind)&&(r.title+r.text+r.date).toLowerCase().includes(q.toLowerCase()));
  const skip=(page-1)*size;
  const start=Math.max(0,skip-manual.length);
  const [count,posts]=await Promise.all([
    prisma.officialPost.count({where}),
    prisma.officialPost.findMany({where,orderBy:[{publishedAt:"desc"},{id:"desc"}],skip:start,take:size+manual.length,
      select:{id:true,publishedAt:true,title:true,summary:true,kind:true}})
  ]);
  const auto=posts.map(post=>({
    date:new Date(+post.publishedAt+9*3600000).toISOString().slice(0,10),
    kind:post.kind,title:post.title,text:post.summary,source:original(post.id),
    href:"/updates/"+post.id,label:"한국어 번역 전문"
  }));
  const rows=[...auto,...manual].sort((a,b)=>b.date.localeCompare(a.date)).slice(skip-start,skip-start+size);
  return {rows,pages:Math.ceil((count+manual.length)/size)};
}

export async function latestNews(){
  const latest=await prisma.officialPost.findFirst({orderBy:{publishedAt:"desc"},select:{title:true,publishedAt:true,id:true}});
  return latest?{title:latest.title,date:new Date(+latest.publishedAt+9*3600000).toISOString().slice(0,10),href:"/updates/"+latest.id}:null;
}
