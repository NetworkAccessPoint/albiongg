import {it,expect} from "vitest";
import {noticeOrder,launcherLinks,forumLinks,verifiedLink,linkKey} from "@/lib/albion/official-links";

const site="https://albiononline.com/news/winter";
const forum="https://forum.albiononline.com/index.php/Thread/226004";
const tile=(url:string,title:string)=>'<a href="'+url+'?utm_source=launcher-center"><h2 class="tile-headline"><span>'+title+'</span></h2></a>';
const post={gid:"111",appid:761890,feedname:"steam_community_announcements",date:1796900000,title:"Updates From the Devs",contents:"[h3]Combat Balance[/h3][url="+forum+"][b]here[/b][/url]"};
it("pairs Korean and English notices by canonical URL, without tracking or external URLs",()=>{
  const links=launcherLinks(tile(site,"겨울 공지")+tile("https://fake.example/news/a","거짓"),tile(site,"Winter"));
  expect(links).toEqual([{url:site,title:"겨울 공지",english:"Winter"}]);
});
it("only accepts official announcement thread references and merges slug variants",()=>{
 const data={appnews:{appid:761890,newsitems:[post,{...post,gid:"112",appid:2,contents:post.contents.replace("226004","700000")},{...post,contents:post.contents.replace("226004","226004-Title/")}]}};
 expect(forumLinks(data)).toEqual([{url:forum,title:"전투 밸런스",english:"Combat Balance",referencedAt:1796900000}]);
 expect(linkKey(forum)).toEqual(linkKey(forum+"-Title/?s=123"));
});
it("requires an official URL, verified date, Korean title and link-free summary",()=>{
 const input={url:forum,title:"공식 개발 소식",english:"Developer update",summary:"개발진이 서버 성능 개선 계획을 발표했습니다.",date:"2026-04-03"};
 expect(verifiedLink(input)).toMatchObject(input);
 for(const bad of [{url:site+".evil/abc"},{url:"https://albiononline.com.evil.net/news/a"},{url:forum+"/page/2"},{summary:"https://spam.net 도메인"},{date:"2026-02-30"}])
 expect(()=>verifiedLink({...input,...bad})).toThrow();
});

it("uses the announcement time rather than insertion order for forum references",()=>{
 const base={url:forum,title:"일정",english:"Schedule",seen:"2026-12-31T01:01:00Z"};
 const older={...base,referencedAt:1788600000};
 const newer={...base,referencedAt:1796900000,seen:"2026-12-31T01:00:00Z"};
 expect([older,newer].sort(noticeOrder)[0]).toEqual(newer);
 expect([newer,{...base,date:"2026-12-30"}].sort(noticeOrder)[0]).toHaveProperty("date");
});
