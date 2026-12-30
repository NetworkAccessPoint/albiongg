"use client";
import {useEffect,useState} from "react";
import {period} from "@/lib/albion/planner";
import {servers,type ServerKey} from "@/lib/albion/bonus-servers";
type Task={name:string;done:number|null};

export function Planner({server,weekly,now}:{server:ServerKey;weekly:boolean;now:number}){
  const key="agg:plan:"+server+":"+weekly;
  const [tasks,set]=useState<Task[]>([]);
  const [error,warn]=useState(false);
  const [name,input]=useState("");
  const title=weekly?"주간":"일일";
  const current=period(now,server,weekly);
  useEffect(()=>{
    function read(){
      try{
        const list=JSON.parse(localStorage.getItem(key)??"null");
        if(list===null)set((weekly?["길드 활동 일정 확인","장비 재고 점검"]:["오늘의 보너스 확인","섬 수확"]).map(name=>({name,done:null})));
        else if(Array.isArray(list))set(list.filter(t=>typeof t?.name==="string" && (t.done===null||Number.isInteger(t.done))));
      }catch{warn(true)}
    }
    read();
    function sync(e:StorageEvent){if(e.key===key||!e.key)read()}
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[key,weekly]);
  function save(next:Task[]){
    set(next);
    try{localStorage.setItem(key,JSON.stringify(next));warn(false)}catch{warn(true)}
  }
  const checked=tasks.filter(t=>t.done===current).length;
  return <section className="panel-surface min-w-0 space-y-2 p-4 text-sm">
    <h3 className="font-bold">{title} 계획 <span className="text-amberforge-300">{checked} / {tasks.length}</span></h3>
    <p className="text-xs text-slate-400">{weekly?"매주 월요일":"매일"} {(servers[server].utcHour+9)%24}시 (한국 시간) 체크 초기화</p>
    {tasks.map((t,i)=><div key={t.name} className="flex items-center gap-2">
      <label className="flex min-h-10 min-w-0 grow items-center gap-2 break-all"><input className="size-4 shrink-0 accent-amberforge-400" type="checkbox" checked={t.done===current} onChange={e=>save(tasks.map((v,j)=>i===j?{...v,done:e.target.checked?current:null}:v))}/><span className={t.done===current?"text-slate-400 line-through":""}>{t.name}</span></label>
      <button className="shrink-0 p-2 text-xs text-slate-400" aria-label={t.name+" 삭제"} onClick={()=>save(tasks.filter((_,j)=>j!==i))}>삭제</button></div>)}
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(name.trim()&&!tasks.some(t=>t.name===name.trim())){save([...tasks,{name:name.trim(),done:null}]);input("")}}}>
      <input className="min-w-0 grow rounded bg-obsidian-950 p-2" aria-label={title+" 계획 추가"} placeholder="할 일 입력" maxLength={50} value={name} onChange={e=>input(e.target.value)}/>
      <button className="btn-forge p-2" disabled={!name.trim()||tasks.some(t=>t.name===name.trim())}>추가</button>
    </form>
    {error&&<p role="alert">브라우저에 저장할 수 없습니다.</p>}
  </section>
}
