import {servers,type ServerKey} from "./bonus-servers";
export function period(now:number,server:ServerKey,weekly:boolean){
  const offset=(servers[server].utcHour+9)%24-9;
  const day=Math.floor((now-offset*3600000)/86400000);
  return weekly?Math.floor((day+3)/7):day;
}
