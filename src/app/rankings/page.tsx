import {Prisma} from "@prisma/client";
import Link from "next/link";
import {prisma} from "@/lib/db";
import {getDbCache,setDbCache} from "@/lib/db-cache";
import {servers,type ServerKey} from "@/lib/albion/bonus-servers";
import {weaponLabel} from "@/lib/albion/gameinfo";
import {collectKillboardEvents} from "@/lib/albion/killboard-collector";

export const metadata={title:"공개 전적 랭킹 · AlbionGG"};
export const dynamic="force-dynamic";
const kinds={guild:"길드",player:"플레이어",weapon:"무기"};
type Row={name:string;kills:number;place:number;previous:number|null};
type Report={rows:Row[];time:string};
async function rankings(region:ServerKey,kind:keyof typeof kinds,days:number):Promise<Report>{
  const key=["ranking",region,kind,days].join(":");
  const hit=await getDbCache<Report>(key);
  if(hit)return hit.payload;
  if(kind!=="guild")await collectKillboardEvents(region).catch(()=>0);
  const now=new Date();
  const since=new Date(+now-days*86400000);
  const before=new Date(+now-days*172800000);
  const source=kind==="guild"?Prisma.sql`
    SELECT g->>'name' AS name,(g->>'kills')::int AS kills,b."startTime" AS ts
    FROM "BattleSummary" b CROSS JOIN LATERAL jsonb_array_elements(b."topGuilds") g
    WHERE region=${region} AND "startTime" BETWEEN ${before} AND ${now}`
    :Prisma.sql`
    SELECT ${kind==="player"?Prisma.sql`"killerName"`:Prisma.sql`"killerWeapon"`} AS name,1 AS kills,"timestamp" AS ts
    FROM "KillboardEvent" WHERE region=${region} AND "timestamp" BETWEEN ${before} AND ${now}`;
  const rows=await prisma.$queryRaw<Row[]>`
    WITH samples AS (${source}), totals AS (
      SELECT name,ts>=${since} AS recent,sum(kills)::int AS kills
      FROM samples WHERE name IS NOT NULL AND name<>'' AND kills>0 GROUP BY 1,2
    ), ranked AS (
      SELECT *,rank() OVER(PARTITION BY recent ORDER BY kills DESC)::int AS place FROM totals
    ) SELECT a.name,a.kills,a.place,b.place AS previous FROM ranked a
    LEFT JOIN ranked b ON b.name=a.name AND NOT b.recent
    WHERE a.recent ORDER BY a.place,a.name LIMIT 50`;
  const report={rows,time:now.toISOString()};
  await setDbCache(key,"ranking",report,300000);
  return report;
}

export default async function Rankings({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const sp=await searchParams;
  const region=sp.region==="americas"||sp.region==="europe"?sp.region:"asia";
  const kind=sp.kind==="player"||sp.kind==="weapon"?sp.kind:"guild";
  const days=sp.days==="3"?3:1;
  const report=await rankings(region,kind,days);
  const tabs=(id:string,options:Record<string,string>,current:string)=><div className="flex flex-wrap gap-2">{Object.entries(options).map(([k,label])=><a key={k} aria-current={current===k?"page":undefined} href={"/rankings?"+new URLSearchParams({region,kind,days:String(days),[id]:k})} className="rounded-lg border border-obsidian-700 px-3 py-2 text-sm aria-current:border-amberforge-400 aria-current:text-amberforge-300">{label}</a>)}</div>;
  return <div className="space-y-4">
    <section className="frontier build-banner"><p className="kicker">Killboard</p><h1>공개 전적 랭킹</h1><p className="text-sm">{servers[region].label} · 최근 {days*24}시간 · 수집 표본 상위 50개</p></section>
    <nav className="flex flex-wrap justify-between gap-3">{tabs("region",{asia:"아시아",europe:"유럽",americas:"아메리카"},region)}{tabs("kind",kinds,kind)}{tabs("days",{"1":"24시간","3":"3일"},String(days))}</nav>
    <p className="text-xs leading-6 text-slate-400">{kind==="guild"?"수집된 전투의 길드별 킬 합계 · 초기 기록은 상위 길드만 포함됩니다.":kind==="player"?"플레이어 이름을 기록한 시점 이후 공개 킬 표본만 집계합니다.":"공개 킬 표본의 주무기 기준으로 티어와 인챈트를 합산합니다."} 직전 동일 기간 대비 순위 · 비교 기록이 없으면 — · 동점은 공동 순위 · {new Date(report.time).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})} KST</p>
    <section className="panel-surface p-3">
      {!report.rows.length?<p role="status">아직 수집된 {kinds[kind]} 킬 기록이 없습니다.</p>:<table className="w-full table-fixed text-right text-sm"><thead><tr><th className="w-10">순위</th><th className="pl-3 text-left">{kinds[kind]}</th><th className="w-16">킬</th><th className="w-14">변동</th></tr></thead>
      <tbody>{report.rows.map(r=><tr key={r.name} className="border-t border-obsidian-700"><td>{r.place}</td><td className="break-all pl-3 text-left"><Link className="block py-3 text-amberforge-300" prefetch={false} href={kind==="guild"?"/battles?"+new URLSearchParams({region,guild:r.name}):kind==="player"?"/live?"+new URLSearchParams({region,q:r.name}):"/items?"+new URLSearchParams({region,id:"T6_"+r.name,tier:"6"})}>{kind==="weapon"?weaponLabel(r.name):r.name}</Link></td><td>{r.kills.toLocaleString()}</td><td>{r.previous===null?"—":r.previous===r.place?"0":(r.previous>r.place?"↑":"↓")+Math.abs(r.previous-r.place)}</td></tr>)}</tbody></table>}
    </section>
  </div>
}
