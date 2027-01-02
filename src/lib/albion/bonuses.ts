import { servers, type ServerKey, type TodayBonuses } from "./bonus-servers";

const labels: Record<string, string> = {
  "p-arcanestaff": "비전 지팡이",
  "p-axe": "도끼",
  "p-bag": "가방",
  "p-bow": "활",
  "p-cape": "망토",
  "p-clothhelmet": "천 두건",
  "p-clotharmor": "천 로브",
  "p-clothshoes": "천 샌들",
  "p-crossbow": "석궁",
  "p-cursestaff": "저주 지팡이",
  "p-dagger": "단검",
  "p-fiber": "섬유 제련",
  "p-firestaff": "화염 지팡이",
  "p-food": "요리",
  "p-froststaff": "냉기 지팡이",
  "p-gatherergear": "채집 장비",
  "p-hammer": "해머",
  "p-hide": "가죽 제련",
  "p-holystaff": "신성 지팡이",
  "p-leatherhelmet": "가죽 후드",
  "p-leatherarmor": "가죽 재킷",
  "p-leathershoes": "가죽 신발",
  "p-mace": "메이스",
  "p-naturestaff": "자연 지팡이",
  "p-offhand": "보조무기",
  "p-ore": "광석 제련",
  "p-platearmor": "판금 갑옷",
  "p-plateshoes": "판금 신발",
  "p-platehelmet": "판금 투구",
  "p-potion": "연금술",
  "p-quarterstaff": "쿼터스태프",
  "p-shapeshifterstaff": "변신 지팡이",
  "p-spear": "창",
  "p-rock": "석재 제련",
  "p-sword": "검",
  "p-tools": "채집 도구",
  "p-knuckles": "전투 장갑",
  "p-wood": "목재 제련",
  "g-gathering-bonus-fiber": "섬유 채집",
  "g-gathering-bonus-fishing": "낚시",
  "g-gathering-bonus-hide": "가죽 채집",
  "g-gathering-bonus-ore": "광석 채집",
  "g-gathering-bonus-stone": "석재 채집",
  "g-gathering-bonus-wood": "목재 채집",
  "g-the-great-hunt": "추적 사냥",
  "e-gather-your-party": "그룹·레이드 던전",
  "e-call-of-the-depths": "심연의 부름",
  "e-corrupted-dungeoneering": "오염된 던전",
  "e-faction-rivalry": "세력 전쟁",
  "e-fame-rush": "명성 러시",
  "e-hellgate-frenzy": "헬게이트",
  "e-invade-the-enemy-strongholds": "고정 던전",
  "e-mist-opportunities": "안개의 부름",
  "e-roads-of-avalon": "아발론의 길",
  "e-roam-the-open-world": "오픈월드 사냥",
  "e-solo-dungeoneering": "솔로 던전",
  "e-through-mist-and-smoke": "안개와 연기 너머",
  "s-uncle-frost-returns-to-albion": "엉클 프로스트의 귀환",
  "s-allhallows": "할로윈",
  "s-keeper-uprising": "키퍼의 반란",
  "s-the-rites-of-spring": "봄의 의식",
  "s-the-living-legacy-anniversary-event-is-here": "알비온 온라인 기념일",
};

// Only the current calendar row contains the actual production percentage.
// Seasonal events span multiple days and are marked separately by the tracker.
export function parseBonuses(
  html: string,
  server: ServerKey,
  now: number,
): TodayBonuses | null {
  const start = Date.parse(
    html.match(/<time dateTime="([^"]+)" data-local="clock"/)?.[1] ?? "",
  );
  const expires = start + 86400000;
  if (
    !Number.isFinite(start) ||
    new Date(start).getUTCHours() !== servers[server].utcHour ||
    now < start ||
    now >= expires
  )
    return null;
  const row = html.match(
    /kb-bns-day--today[^>]*data-day="([\d-]+)"[^>]*>([\s\S]*?)(?=data-day="|<\/section>)/,
  );
  if (
    !row ||
    row[1] !==
      new Date(server === "asia" ? expires : start).toISOString().slice(0, 10)
  )
    return null;
  const production: string[] = [],
    events: string[] = [];
  for (const [, key, content] of row[2].matchAll(
    /data-bns-pick="([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/g,
  )) {
    const text = content.replace(/<[^>]*>/g, "").trim();
    if (key.startsWith("p-")) {
      const pct = text.match(/^\+\d+%/i)?.[0];
      if (pct) production.push(labels[key] ? labels[key] + " " + pct : text);
    } else if (/^[eg]-/.test(key))
      events.push(labels[key] ?? text.slice(0, 60));
  }
  for (const [tag] of html.matchAll(
    /<a [^>]*data-family="fixed"[^>]*data-on="now"[^>]*>/g,
  )) {
    const key = tag.match(/data-key="([^"]+)"/)?.[1];
    const name =
      key && (labels[key] ?? tag.match(/data-noun="([^"]{1,80})"/)?.[1]);
    if (name) events.push(name);
  }
  if (!production.length && !events.length && !row[2].includes("kb-bns-gap"))
    return null;
  return { production: [...new Set(production)], events: [...new Set(events)], expires };
}
