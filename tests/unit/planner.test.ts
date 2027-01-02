import {it,expect} from "vitest";
import {period} from "@/lib/albion/planner";
it("resets once at Monday local server time and keeps weekly progress on Tuesday",()=>{
  for(const [server,hour] of [["asia",8],["europe",19],["americas",19]] as const){
    const monday=Date.UTC(2026,11,28,hour-9);
    expect(period(monday-1,server,true)).not.toBe(period(monday,server,true));
    expect(period(monday,server,true)).toBe(period(monday+86400000,server,true));
    expect(period(monday,server,false)).not.toBe(period(monday+86400000,server,false));
  }
});
