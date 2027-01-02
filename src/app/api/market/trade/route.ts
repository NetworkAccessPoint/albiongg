import {z} from "zod";
import {MARKET_CITIES,AODP_HOSTS,getItemMarketSnapshot,cleanDate} from "@/lib/albion/market";
const series=z.array(z.object({location:z.string(),quality:z.number(),item_id:z.string(),data:z.array(z.object({timestamp:z.string(),avg_price:z.number()}))}));
export async function GET(req:Request){
  const parsed=z.object({region:z.enum(["asia","europe","americas"]),city:z.enum(MARKET_CITIES),item:z.string().regex(/^T[1-8]_[A-Z0-9_]{1,65}(@[1-4])?$/)}).safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if(!parsed.success)return Response.json({error:true},{status:400});
  const {region,city,item}=parsed.data;
  const url="https://"+AODP_HOSTS[region]+"/api/v2/stats/history/"+encodeURIComponent(item)+".json?locations="+encodeURIComponent(city)+"&qualities=1&time-scale=24";
  const [snapshot,records]=await Promise.all([
    getItemMarketSnapshot(region,item,1).catch(()=>null),
    fetch(url,{next:{revalidate:900},signal:AbortSignal.timeout(8000)}).then(r=>r.json()).then(v=>series.parse(v)).catch(()=>[])
  ]);
  const history=(records.find(r=>r.location===city&&r.quality===1&&r.item_id===item)?.data??[]).flatMap(p=>{
    const date=cleanDate(p.timestamp);
    return date&&Date.parse(date)<=Date.now()&&Date.parse(date)>=Date.now()-30*86400000&&p.avg_price>0?[{date:date.slice(0,10),price:p.avg_price}]:[];
  }).sort((a,b)=>a.date.localeCompare(b.date)).slice(-7);
  return Response.json({cities:snapshot?.cities??[],history});
}
