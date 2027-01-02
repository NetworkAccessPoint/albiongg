import {it,expect,vi} from "vitest";
import {parseNews, translateNews, publishNews} from "@/lib/albion/official-news";
const raw={appid:761890,feedname:"steam_community_announcements",gid:"1850460852984814",title:"Changelog: Dragonfire Patch 5",date:1798646457,contents:"[img]//foo[/img][h2]Combat changes[/h2][list][*]Slow: 15% → 25%[/*][/list]"};
const feed=(rows:unknown[])=>({appnews:{appid:761890,newsitems:rows}});
const post=()=>parseNews(feed([raw]),raw.date*1000)[0];
const ko={title:"드래곤파이어 패치 5",summary:"전투 중 감속 효과가 강화되었습니다.",body:"전투 변경 사항\n감속 효과가 15%에서 25%로 증가했습니다."};
it("accepts only official app announcements, strips markup and preserves numbers",()=>{
 const rows=parseNews(feed([raw,raw,{...raw,gid:"33",feedname:"third_party"},{...raw,gid:"44",appid:22}]),raw.date*1000);
 expect(rows).toHaveLength(1);
 expect(rows[0]).toMatchObject({kind:"패치",body:"Combat changes\nSlow: 15% → 25%"});
 expect(parseNews(feed([{...raw,title:"New Event"}]),raw.date*1000)[0].kind).toBe("공지");
 expect(()=>parseNews(feed([]))).toThrow();
});
it("updates a changed article once and leaves the previous translation on failure",async()=>{
 const write=vi.fn(), translate=vi.fn().mockResolvedValue(ko);
 const item=post();
 await publishNews([item],new Map([[item.id,item.hash]]),translate,write);
 expect(translate).not.toHaveBeenCalled();
 await publishNews([item],new Map([[item.id,"old"]]),translate,write);
 expect(write).toHaveBeenCalledTimes(1);
 translate.mockRejectedValueOnce(Error("timeout"));
 await expect(publishNews([item],new Map(),translate,write)).rejects.toThrow();
 expect(write).toHaveBeenCalledTimes(1);
});
it("rejects incomplete, non-Korean or linked machine output",async()=>{
 for(const body of ["English only","한글 https://spam.invalid","감속 수치가 변경되었습니다."]){
   await expect(translateNews(post(),async()=>({...ko,body}))).rejects.toThrow();
 }
 expect(await translateNews(post(),async()=>ko)).toEqual(ko);
});
