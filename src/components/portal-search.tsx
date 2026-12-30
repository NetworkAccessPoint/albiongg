import Link from "next/link";
import index from "@/lib/albion/gear-index.json";
import gear from "@/lib/albion/gear-ko.json";
import weapons from "@/lib/albion/weapons-ko.json";
import mobs from "@/lib/albion/game-mobs.json";
import zones from "@/lib/albion/world-zones.json";
import {itemSearchText} from "@/lib/albion/item-search";

const normalize=(text:string)=>text.toLowerCase().replaceAll(" ","");
const labels:Record<string,string>={...gear,...weapons};
const equipment=Object.entries(index).map(([code,name])=>[code,labels[code]??name]);
export default function PortalSearch({name,region}:{name:string;region:string}){
  const q=normalize(name);
  const matches=(text:string)=>normalize(text).includes(q);
  const results = [
    ...Object.entries({asia:"아시아",europe:"유럽",americas:"아메리카"})
      .filter(([r])=>region==="all" || r===region)
      .map(([r,label])=>["길드",name+" · "+label,"/battles?"+new URLSearchParams({guild:name,region:r})]),
    ...equipment.filter(([code,label])=>matches(itemSearchText(label)+" "+code)).slice(0,4).map(([code,label])=>{
      return ["아이템",label,"/items?"+new URLSearchParams({id:"T6_"+code,tier:"6",region})];
    }),
    ...mobs.rows.filter(m=>matches(m.ko+" "+m.en+" "+m.code)).slice(0,3).map(m=>["몬스터",m.ko+" · "+m.en,"/mobs?q="+encodeURIComponent(m.code)]),
    ...zones.filter(z=>matches(z.name)).slice(0,4).map(z=>["지역",z.name,"/world?zone="+encodeURIComponent(z.id)])
  ];
  return <nav aria-label="통합 검색 결과" className="panel-surface mt-2 max-h-72 overflow-y-auto p-2 text-sm">
    <p className="px-2 py-1 text-xs text-slate-400">Enter로 캐릭터 검색 · 아래에서 다른 결과 선택</p>
    {results.map(([kind,label,href])=><Link key={href} href={href} prefetch={false} className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-obsidian-800 focus:bg-obsidian-800">
      <span className="w-14 shrink-0 text-amberforge-300">{kind}</span><span className="min-w-0 break-all">{label}</span>
    </Link>)}
  </nav>
}
