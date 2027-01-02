import type { CuratedBuild } from "./build-catalog";
import { inferWeaponLine } from "./weapon-line";

const news="https://albiononline.com/news/";
const notes="https://forum.albiononline.com/index.php/Thread/";
export const updates=[
  {date:"2026-12-29",kind:"공지",title:"연말 보상과 엉클 프로스트 종료 일정",
   text:"한국 시간으로 강림절 도전은 1월 1일 오전 8시 59분 59초까지입니다. 엉클 프로스트는 1월 4일 아시아 오전 8시, 유럽·아메리카 오후 7시에 종료됩니다.",
   source:news+"last-chance-holiday-events",href:"/events",label:"서버 일정 보기"},
  {date:"2026-12-15",kind:"공지",title:"2026년 결산 · 진영전과 편의 기능",
   text:"진영전 깃발이 추가되고 레드존 도적 습격이 개편됐습니다. 파티원 모두 표식을 지정할 수 있고, 단축키로 다른 플레이어의 장비를 살펴볼 수 있습니다.",
   source:news+"dev-talk-2026-review",href:"/world",label:"월드맵 열기"},
  {date:"2026-12-10",kind:"공지",title:"개발 계획 · 2027년 길드 시즌",
   text:"개발진은 길드 시즌 개편을 준비하며 시즌 단위로 규칙을 시험하는 방향을 소개했습니다. 세부 규칙과 적용 시점은 추후 공지를 확인하세요.",
   source:news+"dev-updates-2026",href:"/battles",label:"길드 전투 분석"},
  {date:"2026-11-17",kind:"공지",title:"시즌 35 · 영지 초기화 일정",
   text:"연장된 시즌에 맞춰 침공의 날이 추가됐습니다. 공지 기준 영지 초기화 예정일은 12월 19일, 1월 16일, 2월 6일입니다.",
   source:news+"season-35-starts",href:"/events#planner",label:"개인 일정 열기"},
  {date:"2026-10-12",kind:"패치",title:"Dragonfire 3 · 소형 포탈과 모바일 조준",
   text:"옐로존 소형 포탈의 출현 빈도가 높아졌습니다. 잠금 시간은 5분, 입장 가능 시간은 10분으로 조정됐습니다. 모바일에는 전투 대상 선택 옵션이 추가됐습니다.",
   source:news+"dragonfire-patch-3",href:"/world",label:"지역 찾기"},
  {date:"2026-06-29",kind:"밸런스",line:"활",title:"활 · Speed Shot · Radiant Wilds 3",
   text:"사거리 13m → 15m. 첫 타격 피해가 낮아진 대신 4초 안에 한 번 더 사용할 수 있습니다. 재사용 시 대기시간은 15초입니다.",
   source:notes+"223405-29-June-2026-Combat-Balance-Changes-Radiant-Wilds-Patch-3/",href:"/items?id=T4_2H_BOW",label:"활 도감"},
  {date:"2026-05-26",kind:"밸런스",line:"비전 지팡이",title:"그레이트 아케인 스태프 · Time Freeze",
   text:"몬스터 기절 시간 3.5초 → 2.5초. 아케인 계열 공통 스킬 Magic Shock의 시전 후 제자리 대기 시간은 0.2초에서 0초로 줄었습니다.",
   source:notes+"222805-26-May-2026-Combat-Balance-Changes-Radiant-Wilds-Patch-2/",href:"/items?id=T4_2H_ARCANESTAFF",label:"스태프 도감"},
  {date:"2026-05-04",kind:"밸런스",line:"도끼",title:"도끼 · Adrenaline Boost와 Rending Strike",
   text:"Adrenaline Boost의 최대 지속 시간은 7초 → 9초로 늘었습니다. Rending Strike 사용 후 제자리 대기 시간이 사라졌습니다.",
   source:notes+"222332-4-May-2026-Combat-Balance-Changes-Radiant-Wilds-Patch-1/",href:"/items?id=T4_MAIN_AXE",label:"도끼 도감"},
  {date:"2026-02-23",kind:"밸런스",line:"활",title:"활 · Speed Shot · Realm Divided II",
   text:"재사용 대기시간 15초 → 10초. 이동 속도 증가는 5초간 20%에서 2초간 30%로 조정됐습니다. 6월 후속 변경도 함께 확인하세요.",
   source:notes+"220738-23-February-2026-Combat-Balance-Changes-Realm-Divided-Part-II/",href:"/updates?kind=밸런스&q=활",label:"활 변경 이력"},
  {date:"2026-12-31",kind:"공략",title:"사망 후 재구매 예산 잡기",
   text:"캐릭터 전적의 장비·무기에서 사망 시점을 고르고 빌더로 가져오세요. 구매 도시를 정한 뒤 5세트를 선택하고, 시세가 없는 장비와 탈것·가방 값은 따로 더하세요.",
   source:"",href:"/builder",label:"빌더 열기"},
  {date:"2026-12-31",kind:"공략",title:"길드전에서 반복해서 만나는 상대 찾기",
   text:"길드를 검색해 같은 전투에 자주 등장하는 길드를 살펴보세요. 직접 맞붙은 상대는 상세 킬 기록이 있는 전투에서 확인하고, 여러 페이지에서 최대 5건을 골라 합산하세요.",
   source:"",href:"/battles",label:"길드 검색"},
  {date:"2026-12-31",kind:"공략",title:"무역 출발 전 손익 확인",
   text:"출발지 판매 주문과 도착지 구매 주문의 잔량을 게임 안에서 확인하세요. 실제 판매 세율과 왕복 운송비를 넣고, 도시별 거래 이력의 날짜와 가격 편차도 함께 확인하세요.",
   source:"",href:"/market?item=T4_MAIN_SWORD",label:"무역 계산기"}
];

export function buildLine(build: CuratedBuild) {
  const code = build.gear.find(item => item.slot === "주무기")?.itemCode ?? "";
  return inferWeaponLine(code.replace(/^T\d+_/, ""));
}

export function balanceUpdates(line: string) {
  return updates.filter(note => note.line === line);
}
