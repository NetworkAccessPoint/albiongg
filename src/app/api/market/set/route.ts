import {z} from "zod";
import {fetchAodpPrices,MARKET_CITIES,cleanDate} from "@/lib/albion/market";
export async function GET(req:Request){
  const sp=new URL(req.url).searchParams;
  const parsed=z.object({region:z.enum(["asia","europe","americas"]),city:z.enum(MARKET_CITIES).exclude(["Black Market"]),items:z.array(z.string().regex(/^T[1-8]_[A-Z0-9_]{1,65}(@[1-4])?$/)).min(1).max(8)})
    .safeParse({region:sp.get("region"),city:sp.get("city"),items:sp.get("items")?.split(",")});
  if(!parsed.success)return Response.json({error:true},{status:400});
  const {region,city,items}=parsed.data;
  const prices:Record<string,number>={};
  try {
    for(const row of await fetchAodpPrices(region,items,[1])){
      const ms=Date.parse(cleanDate(row.sell_price_min_date)??"");
      if(row.city===city && row.quality===1 && row.sell_price_min>0 && ms>=Date.now()-86400000 && ms<=Date.now()+60000)prices[row.item_id]=row.sell_price_min;
    }
    return Response.json({prices});
  }catch{return Response.json({error:true},{status:502})}
}
