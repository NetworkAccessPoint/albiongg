export type BuildContentCategory =
  | "static"
  | "mists"
  | "corrupted"
  | "avalon"
  | "avalon_raid"
  | "small_scale"
  | "zvz"
  | "faction"
  | "ganking"
  | "openworld"
  | "solo_dungeon"
  | "tracking"
  | "hellgate"
  | "crystal_arena"
  | "hce"
  | "gathering"
  | "transport";

export type BuildRole = "melee" | "ranged" | "tank" | "healer" | "solo_pve";

export type BuildDifficulty = "입문" | "중급" | "상급";

export type BuildBudget = "저예산 (4.1~5.1)" | "표준 (6.1~7.1)" | "고투자 (8.1+)";

export interface BuildGearSlot {
  slot: "주무기" | "보조무기" | "머리" | "갑옷" | "신발" | "망토" | "음식" | "포션";
  name: string;
  itemCode?: string;
}

export interface CuratedBuild {
  id: string;
  title: string;
  subtitle: string;
  content: BuildContentCategory;
  contentLabel: string;
  role: BuildRole;
  roleLabel: string;
  difficulty: BuildDifficulty;
  budget: BuildBudget;
  tierGuide: string;
  summary: string;
  gear: BuildGearSlot[];
  skills: {
    q: string;
    w: string;
    e: string;
    passive: string;
    armor: string;
  };
  tips: string[];
  alternatives: string[];
}

export const BUILD_CONTENT_TABS: Array<{
  id: "all" | BuildContentCategory;
  label: string;
  description: string;
}> = [
  { id: "all", label: "전체", description: "모든 주요 콘텐츠 추천 빌드" },
  {
    id: "static",
    label: "스태틱 던전",
    description: "솔로/그룹 스태틱 몹몰이·보스 파밍 특화",
  },
  {
    id: "mists",
    label: "미스트",
    description: "솔로/듀오 안개 교전·기동성 중심 메타",
  },
  {
    id: "corrupted",
    label: "오염된 던전",
    description: "1v1 침입·방어 정석 결투 세팅",
  },
  {
    id: "avalon",
    label: "아발론 로드",
    description: "녹색/파란 상자 파밍 및 소규모 교전",
  },
  {
    id: "small_scale",
    label: "소규모 로밍",
    description: "2~7인 길드 로밍·갱킹·오브젝트 교전",
  },
  {
    id: "zvz",
    label: "ZvZ · 대규모",
    description: "영토전·성채전·길드 대규모 한타 조합",
  },
  {
    id: "openworld",
    label: "오픈월드 파밍",
    description: "블랙존/레드존 솔로 명성작 및 저예산 세팅",
  },
  {
    id: "hellgate",
    label: "헬게이트",
    description: "2v2 / 5v5 집중 교전용 검증 세팅",
  },
  {
    id: "crystal_arena",
    label: "수정 아레나 (5v5)",
    description: "5v5 점령전 · 랭크 수정 아레나 정석 세팅",
  },
  {
    id: "ganking",
    label: "갱킹 · 탈것 사냥",
    description: "기동성·CC·탈것 격추 특화 갱킹 세팅",
  },
  {
    id: "faction",
    label: "세력전 · 도적 습격",
    description: "레드/옐로존 팩션전 · 도적 습격 가성비 한타",
  },
  {
    id: "avalon_raid",
    label: "아발론 엘리트 레이드",
    description: "20인 아발론 던전 고티어 레이드 핵심 역할",
  },
  {
    id: "hce",
    label: "HCE (하드코어 원정)",
    description: "사망 손실 없는 8.3~8.4 고수익 5인 원정",
  },
  {
    id: "tracking",
    label: "추적 사냥",
    description: "1~4인 블랙존/레드존 추적 보스·아티팩트 파밍",
  },
  {
    id: "solo_dungeon",
    label: "솔로 던전",
    description: "초고속 솔로 무작위 던전 클리어 세팅",
  },
  {
    id: "gathering",
    label: "채집 · 탈출",
    description: "블랙존/아발론 안전 채집 및 갱커 회피 세팅",
  },
  {
    id: "transport",
    label: "운송 · 암시장 밀수",
    description: "칼레온 암시장·레드존 고가 물품 안전 운송",
  },
];

export const BUILD_ROLE_FILTERS: Array<{
  id: "all" | BuildRole;
  label: string;
}> = [
  { id: "all", label: "전체 역할" },
  { id: "solo_pve", label: "솔로 PvE" },
  { id: "melee", label: "근접 딜러" },
  { id: "ranged", label: "원거리 딜러" },
  { id: "tank", label: "탱커" },
  { id: "healer", label: "힐러" },
];

export const CURATED_BUILDS: CuratedBuild[] = [
  // ================= 스태틱 던전 =================
  {
    id: "static-shadowcaller-solo",
    title: "섀도우콜러 솔로 스태틱",
    subtitle: "솔로 스태틱 몹몰이·흡혈 유지력 최강 세팅",
    content: "static",
    contentLabel: "스태틱 던전",
    role: "solo_pve",
    roleLabel: "솔로 PvE",
    difficulty: "중급",
    budget: "고투자 (8.1+)",
    tierGuide: "T4 스태틱 8.1~8.3 / T5 스태틱 8.3~8.4 권장",
    summary:
      "무법자 재킷의 광역 흡혈과 섀도우콜러 E(내부 그림자)의 방어력 감소·보호막을 결합해 스태틱 던전 정예 몹 무리를 혼자 정리하는 대표 빌드입니다.",
    gear: [
      { slot: "주무기", name: "섀도우콜러", itemCode: "T8_MAIN_CURSEDSTAFF_AVALON" },
      { slot: "보조무기", name: "크립트캔들", itemCode: "T8_OFF_LAMP_UNDEAD" },
      { slot: "머리", name: "망령 후드", itemCode: "T8_HEAD_LEATHER_UNDEAD" },
      { slot: "갑옷", name: "무법자 재킷", itemCode: "T8_ARMOR_LEATHER_HELL" },
      { slot: "신발", name: "끈기의 신발", itemCode: "T8_SHOES_LEATHER_AVALON" },
      { slot: "망토", name: "림허스트 망토", itemCode: "T8_CAPEITEM_FW_LYMHURST" },
      { slot: "음식", name: "구운 돼지고기", itemCode: "T7_MEAL_ROAST" },
      { slot: "포션", name: "대형 독 포션", itemCode: "T8_POTION_COOLDOWN" },
    ],
    skills: {
      q: "저주받은 낫 (Q3)",
      w: "저주받은 광선 또는 방어구 관통 (W)",
      e: "내부 그림자 (자신에게 시전 시 광역 피해·방깎)",
      passive: "광란 또는 맹독",
      armor: "망령 후드(쿨감 초기화) · 무법자 재킷(생명력 흡수) · 끈기의 신발(은신/이탈)",
    },
    tips: [
      "무법자 재킷이 끝난 직후 망령 후드로 재킷 쿨타임을 초기화해 연속 흡혈을 유지하세요.",
      "보스전이나 다이브 위험 구간에서는 크립트캔들 대신 방패/얼굴파괴자로 안정성을 높일 수 있습니다.",
      "근접 몹을 충분히 모은 뒤 자신에게 E를 걸어 방어력 감소와 광역 도트 딜을 동시에 넣으세요.",
    ],
    alternatives: [
      "보조무기: 안정성 우선 시 페이스브레이커 또는 미스트콜러",
      "신발: 가성비 세팅 시 가죽 신발(상쾌한 질주) 또는 병사 부츠",
    ],
  },
  {
    id: "static-bloodmoon-solo",
    title: "블러드문 스태프 스태틱 브롤러",
    subtitle: "변신 흡혈로 보스·정예 몹을 안정적으로 제압",
    content: "static",
    contentLabel: "스태틱 던전",
    role: "solo_pve",
    roleLabel: "솔로 PvE",
    difficulty: "중급",
    budget: "고투자 (8.1+)",
    tierGuide: "스태틱 솔로 7.3~8.3 권장 (높은 IP 효율)",
    summary:
      "늑대인간 변신 시 강력한 자체 흡혈과 광역 출혈 피해를 바탕으로 스태틱 던전 솔로 파밍과 소규모 다이브 방어까지 동시에 대응하는 빌드입니다.",
    gear: [
      { slot: "주무기", name: "블러드문 스태프", itemCode: "T8_2H_SHAPESHIFTER_MORGANA" },
      { slot: "머리", name: "추적자 후드", itemCode: "T8_HEAD_LEATHER_MORGANA" },
      { slot: "갑옷", name: "무법자 재킷", itemCode: "T8_ARMOR_LEATHER_HELL" },
      { slot: "신발", name: "끈기의 신발", itemCode: "T8_SHOES_LEATHER_AVALON" },
      { slot: "망토", name: "테트포드 망토", itemCode: "T8_CAPEITEM_FW_THETFORD" },
      { slot: "음식", name: "구운 돼지고기", itemCode: "T7_MEAL_ROAST" },
      { slot: "포션", name: "대형 저항 포션", itemCode: "T7_POTION_STONESKIN" },
    ],
    skills: {
      q: "왜곡 (인간) / 야수의 일격 (늑대인간)",
      w: "변신 충전기 (인간) / 혈흔 찢기 (늑대인간)",
      e: "늑대인간 변신 (흡혈 및 광역 마무리)",
      passive: "펄스 충격 또는 생명력 흡수",
      armor: "추적자 후드(체력 50% 이하 딜 증폭) · 무법자 재킷 · 끈기의 신발",
    },
    tips: [
      "인간 폼에서 변신 스택을 빠르게 쌓은 뒤, 무법자 재킷을 켜고 늑대인간으로 변신하면 폭발적인 유지력이 나옵니다.",
      "적 플레이어 난입(다이브) 시에도 1v1·1v2 교전력이 높아 섀도우콜러 대비 생존력이 뛰어납니다.",
    ],
    alternatives: [
      "머리: 쿨타임 관리 중시 시 망령 후드 또는 암살자 후드",
      "망토: 마나 부족 시 림허스트 망토",
    ],
  },
  {
    id: "static-incubus-tank",
    title: "인큐버스 메이스 그룹 스태틱 탱커",
    subtitle: "그룹 스태틱 몹몰이·최대 체력 감소 핵심 탱커",
    content: "static",
    contentLabel: "스태틱 던전",
    role: "tank",
    roleLabel: "탱커",
    difficulty: "중급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "그룹 스태틱(4~7인) 6.1~7.2 권장",
    summary:
      "인큐버스 메이스의 광역 최대 체력 감소와 수호자 갑옷의 피해 감소 오라로 그룹 스태틱 파밍 속도를 극대화하는 정석 PvE 탱커입니다.",
    gear: [
      { slot: "주무기", name: "인큐버스 메이스", itemCode: "T6_MAIN_MACE_HELL" },
      { slot: "보조무기", name: "석관", itemCode: "T6_OFF_TOWERSHIELD_UNDEAD" },
      { slot: "머리", name: "왕실 헬멧", itemCode: "T6_HEAD_PLATE_ROYAL" },
      { slot: "갑옷", name: "가디언 아머", itemCode: "T6_ARMOR_PLATE_SET3" },
      { slot: "신발", name: "헌터 신발", itemCode: "T6_SHOES_LEATHER_SET2" },
      { slot: "망토", name: "마트록 망토", itemCode: "T6_CAPEITEM_FW_MARTLOCK" },
      { slot: "음식", name: "소고기 샌드위치", itemCode: "T8_MEAL_SANDWICH" },
      { slot: "포션", name: "진정 포션", itemCode: "T5_POTION_MOB_RESET" },
    ],
    skills: {
      q: "신성한 대지 (광역 어그로)",
      w: "에어 컴프레서 (몹 몰기)",
      e: "수축의 저주 (적 최대 체력·공격력 대폭 감소)",
      passive: "위협 생성 증가",
      armor: "왕실 헬멧(광역 기절) · 가디언 아머(오라) · 헌터 신발(CC 지속시간 증가)",
    },
    tips: [
      "W(에어 컴프레서)로 몹을 한 점에 모은 직후 E(수축의 저주)를 걸어 블레이징 등 메인 딜러가 한 번에 녹이도록 각을 잡아주세요.",
      "진정 포션은 풀링 실수 시 파티 전멸을 막는 필수 보험입니다.",
    ],
    alternatives: [
      "보조무기: 쿨타임 감소 중시 시 미스트콜러 또는 르뮤(방패)",
      "머리: 생존·어그로 안정화 시 기사 헬멧 또는 병사 헬멧",
    ],
  },
  {
    id: "static-blazing-dps",
    title: "블레이징 스태프 그룹 스태틱 메인 딜러",
    subtitle: "화염 회오리 한 방으로 몹 무리를 녹이는 광역 딜러",
    content: "static",
    contentLabel: "스태틱 던전",
    role: "ranged",
    roleLabel: "원거리 딜러",
    difficulty: "입문",
    budget: "표준 (6.1~7.1)",
    tierGuide: "그룹 스태틱 6.1~8.1 권장",
    summary:
      "탱커가 몹을 모으는 순간 왕실 로브와 E(화염 회오리)를 연계해 압도적인 광역 PvE DPS를 뽑아내는 그룹 던전 필수 딜러입니다.",
    gear: [
      { slot: "주무기", name: "블레이징 스태프", itemCode: "T6_2H_INFERNOSTAFF_MORGANA" },
      { slot: "머리", name: "왕실 두건", itemCode: "T6_HEAD_CLOTH_ROYAL" },
      { slot: "갑옷", name: "왕실 로브", itemCode: "T6_ARMOR_CLOTH_ROYAL" },
      { slot: "신발", name: "끈기의 신발", itemCode: "T6_SHOES_LEATHER_AVALON" },
      { slot: "망토", name: "카엘레온 또는 모르가나 망토", itemCode: "T6_CAPEITEM_MORGANA" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "독 포션", itemCode: "T6_POTION_COOLDOWN" },
    ],
    skills: {
      q: "화염구 또는 불타는 필드",
      w: "화염의 벽 / 화염 포격",
      e: "화염 회오리 (광역 지속 폭딜)",
      passive: "공격적 시전자",
      armor: "왕실 두건(마나 소모 0) · 왕실 로브(아군 딜·시전속도 버프) · 끈기의 신발",
    },
    tips: [
      "탱커가 어그로를 완전히 잡기 전에 E를 쓰면 몹이 흩어집니다. 에어 컴프레서 이후 0.5초 뒤에 시전하세요.",
      "왕실 로브 장판은 파티 전체 딜을 끌어올리므로 쿨타임마다 딜러진 발밑에 깔아주세요.",
    ],
    alternatives: [
      "갑옷: 솔로 딜 극대화 시 드루이드 로브",
      "망토: 마나 여유가 부족하면 림허스트 망토",
    ],
  },

  // ================= 미스트 =================
  {
    id: "mists-battleaxe-brawler",
    title: "배틀액스 만능 브롤러",
    subtitle: "가성비·지속전·캠프 파밍 모두 뛰어난 미스트 정석",
    content: "mists",
    contentLabel: "미스트",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "4.1~6.1 가성비 세팅부터 8.1 고티어까지 전 구간 활약",
    summary:
      "도끼 출혈 스택과 E 2타 회복, 용병 재킷 흡혈을 조합해 1v1 맞딜과 미스트 캠프 파밍을 모두 안정적으로 소화하는 국민 빌드입니다.",
    gear: [
      { slot: "주무기", name: "배틀액스", itemCode: "T6_MAIN_AXE" },
      { slot: "보조무기", name: "횃불", itemCode: "T6_OFF_TORCH" },
      { slot: "머리", name: "헌터 후드", itemCode: "T6_HEAD_LEATHER_SET2" },
      { slot: "갑옷", name: "용병 재킷", itemCode: "T6_ARMOR_LEATHER_SET1" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "테트포드 망토", itemCode: "T6_CAPEITEM_FW_THETFORD" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "대형 치유 포션", itemCode: "T6_POTION_HEAL" },
    ],
    skills: {
      q: "분쇄 강타 (Q3 - 출혈 스택 유지)",
      w: "아드레날린 증폭 (이속·공속) 또는 전투 돌진",
      e: "피의 산적 (출혈 대상 1타 회복 + 2타 추격 마무리)",
      passive: "깊은 상처",
      armor: "헌터 후드(반사) · 용병 재킷(피의 갈망) · 병사 부츠(방랑자의 욕망)",
    },
    tips: [
      "출혈 3스택을 유지한 상태에서 E 1타를 맞추면 체력 회복량이 극대화됩니다.",
      "상대가 퍼지(악령 두건 등)를 들고 있다면 용병 재킷을 켠 직후 끊길 수 있으니 상대 두건 쿨타임을 먼저 빼세요.",
    ],
    alternatives: [
      "보조무기: 방어·딜 밸런스 중시 시 페이스브레이커 또는 뮤삭",
      "머리: 상대 버프 해제 필요 시 악령 두건",
    ],
  },
  {
    id: "mists-carving-sword",
    title: "조각용 소드 기동 브롤러",
    subtitle: "방어력 감소와 최상위 기동성을 갖춘 미스트 1티어",
    content: "mists",
    contentLabel: "미스트",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "중급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "6.1~8.3 미스트 중상위 구간 최상위 픽률",
    summary:
      "검 스택의 이동속도 버프와 조각용 소드 E(방어력 관통 돌진)로 교전 주도권을 쥐고, 미스트워커 재킷으로 상대 핵심 딜을 흘려내는 메타 빌드입니다.",
    gear: [
      { slot: "주무기", name: "조각용 소드", itemCode: "T6_2H_CLEAVER_HELL" },
      { slot: "머리", name: "악령 두건", itemCode: "T6_HEAD_CLOTH_HELL" },
      { slot: "갑옷", name: "미스트워커 재킷", itemCode: "T6_ARMOR_LEATHER_FEY" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "언데드 망토", itemCode: "T6_CAPEITEM_UNDEAD" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "대형 치유 포션", itemCode: "T6_POTION_HEAL" },
    ],
    skills: {
      q: "영웅의 일격 (Q1 - 스택 및 이속 유지)",
      w: "철의 의지 (퍼지 면역) 또는 가르며 돌진",
      e: "공포의 베기 (방어력 대폭 감소 + 돌진)",
      passive: "깊은 상처",
      armor: "악령 두건(버프 해제) · 미스트워커 재킷(무적 구름) · 병사 부츠",
    },
    tips: [
      "W(철의 의지)를 켜고 신발을 쓰면 상대 악령 두건 퍼지에 신발이 지워지지 않습니다.",
      "3스택 E로 상대 방어력을 깎은 타이밍에 평타와 Q를 몰아넣고, 상대 반격기는 미스트워커 재킷으로 받아내세요.",
    ],
    alternatives: [
      "갑옷: 가성비 세팅 시 암살자 재킷 또는 용병 재킷",
      "신발: 짧은 쿨다운 추격 선호 시 수호자/가죽 신발(상쾌한 질주)",
    ],
  },
  {
    id: "mists-deathgivers",
    title: "데스기버 암살자",
    subtitle: "연속 E 폭딜과 은신 리셋으로 승부하는 고기동 암살 빌드",
    content: "mists",
    contentLabel: "미스트",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "상급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "6.1~8.3 숙련자용 미스트 킬캐치 최강",
    summary:
      "단검 3스택 시 E 쿨타임이 초기화되는 메커니즘과 추적자 재킷·암살자 후드 쿨감 연계를 통해 폭발적인 연속 폭딜을 넣는 암살자 빌드입니다.",
    gear: [
      { slot: "주무기", name: "데스기버", itemCode: "T6_2H_DUALSICKLE_UNDEAD" },
      { slot: "머리", name: "악령 두건", itemCode: "T6_HEAD_CLOTH_HELL" },
      { slot: "갑옷", name: "용병 재킷", itemCode: "T6_ARMOR_LEATHER_SET1" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "언데드 망토", itemCode: "T6_CAPEITEM_UNDEAD" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "대형 치유 포션", itemCode: "T6_POTION_HEAL" },
    ],
    skills: {
      q: "치명적 일격 (Q2 - 스택 축적 + 짧은 대시)",
      w: "그림자 검기 (속박·돌진)",
      e: "유령의 일격 (3스택 시 쿨타임 즉시 초기화)",
      passive: "깊은 상처 또는 생명력 흡수",
      armor: "악령 두건(퍼지) · 용병 재킷(지속전) 또는 추적자 재킷(폭딜) · 병사 부츠",
    },
    tips: [
      "반드시 3스택을 채운 뒤 E를 사용해 연속 2회 E 콤보를 넣는 것이 핵심입니다.",
      "상대가 반사(헌터 후드)나 성직자 로브를 켰을 때는 W나 Q로 거리를 벌려 턴을 넘기세요.",
    ],
    alternatives: [
      "갑옷: 단기 폭딜 특화 시 추적자 재킷 또는 암살자 재킷",
      "음식: 쿨감·기동 중시 시 장어 스튜",
    ],
  },

  // ================= 오염된 던전 =================
  {
    id: "cd-firestaff-1v1",
    title: "파이어 스태프 1v1 결투",
    subtitle: "강력한 맞딜과 저예산 효율로 압도하는 오염된 던전 강자",
    content: "corrupted",
    contentLabel: "오염된 던전",
    role: "ranged",
    roleLabel: "원거리 딜러",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "추적자(Stalker) 4.1~5.1 / 학살자(Slayer) 6.1~7.1",
    summary:
      "좁은 통로가 많은 오염된 던전에서 화염의 벽으로 근접 진입을 차단하고, E(화염구)와 성직자 로브 무적으로 맞딜을 이기는 정석 1v1 빌드입니다.",
    gear: [
      { slot: "주무기", name: "파이어 스태프", itemCode: "T6_MAIN_FIRESTAFF" },
      { slot: "보조무기", name: "주문 서적", itemCode: "T6_OFF_BOOK" },
      { slot: "머리", name: "헌터 후드", itemCode: "T6_HEAD_LEATHER_SET2" },
      { slot: "갑옷", name: "성직자 로브", itemCode: "T6_ARMOR_CLOTH_SET2" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "마트록 망토", itemCode: "T6_CAPEITEM_FW_MARTLOCK" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "대형 거대화 포션", itemCode: "T7_POTION_REVIVE" },
    ],
    skills: {
      q: "불타는 화살 (Q1 - 빠른 연사)",
      w: "화염의 벽 (근접 진입 차단·공포)",
      e: "화염구 (강력한 단일 폭딜)",
      passive: "격노한 화염",
      armor: "헌터 후드(반사) · 성직자 로브(영원의 영혼) · 병사 부츠",
    },
    tips: [
      "근접 상대가 붙을 때 발밑에 화염의 벽(W)을 깔아 공포를 걸고 Q·E를 쏟아부으세요.",
      "성직자 로브의 무적 발동 시 공격력이 20% 상승하므로 E를 맞추는 타이밍과 겹치면 킬각이 나옵니다.",
    ],
    alternatives: [
      "주무기: 논타겟 광역 폭딜 선호 시 와일드파이어 스태프",
      "보조무기: 생존력 보강 시 방패 또는 미스트콜러",
    ],
  },
  {
    id: "cd-dual-swords",
    title: "듀얼 소드 1v1 브롤러",
    subtitle: "쉬운 조작과 끊임없는 근접 압박이 강점인 입문 추천 빌드",
    content: "corrupted",
    contentLabel: "오염된 던전",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "추적자 4.1~5.1 입문 최적 세팅",
    summary:
      "뛰어난 기동성과 공속 버프, CC 면역 도약(E)을 활용해 원거리 카이팅을 돌파하고 근접 맞딜에서 우위를 점하는 입문자 친화 1v1 빌드입니다.",
    gear: [
      { slot: "주무기", name: "듀얼 소드", itemCode: "T6_2H_DUALSWORD" },
      { slot: "머리", name: "헌터 후드", itemCode: "T6_HEAD_LEATHER_SET2" },
      { slot: "갑옷", name: "용병 재킷", itemCode: "T6_ARMOR_LEATHER_SET1" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "테트포드 망토", itemCode: "T6_CAPEITEM_FW_THETFORD" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "대형 치유 포션", itemCode: "T6_POTION_HEAL" },
    ],
    skills: {
      q: "영웅의 일격 (Q1)",
      w: "철의 의지 또는 갈라지는 돌진",
      e: "회전 도약 (CC 면역 + 공속 증가)",
      passive: "영웅적 전투",
      armor: "헌터 후드 · 용병 재킷 · 병사 부츠",
    },
    tips: [
      "E 도약 중에는 기절·공포에 면역이므로 파이어 스태프의 화염의 벽이나 저주 E를 씹고 진입할 수 있습니다.",
      "E 사용 직후 공속 버프와 용병 재킷을 함께 켜면 순식간에 풀피 가까이 회복됩니다.",
    ],
    alternatives: [
      "머리: 원거리 상대 시 악령 두건 또는 가디언 헬멧",
      "갑옷: 단기 폭딜 대응 시 성직자 로브",
    ],
  },

  // ================= 아발론 로드 =================
  {
    id: "avalon-druidic-solo",
    title: "드루이드 스태프 솔로 아발론 상자",
    subtitle: "녹색 상자·아발론 보스를 저예산으로 안정 클리어",
    content: "avalon",
    contentLabel: "아발론 로드",
    role: "solo_pve",
    roleLabel: "솔로 PvE",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "4.2~6.1 세팅으로 T6~T8 녹색 상자 솔로 가능",
    summary:
      "자연 지팡이 특유의 강력한 지속 회복과 가시 장판 광역 딜로 아발론 로드 녹색 상자와 정예 보스를 저예산으로도 혼자 처치할 수 있는 빌드입니다.",
    gear: [
      { slot: "주무기", name: "드루이드 스태프", itemCode: "T6_MAIN_NATURESTAFF_KEEPER" },
      { slot: "보조무기", name: "횃불", itemCode: "T6_OFF_TORCH" },
      { slot: "머리", name: "메이지 두건", itemCode: "T6_HEAD_CLOTH_SET3" },
      { slot: "갑옷", name: "용병 재킷", itemCode: "T6_ARMOR_LEATHER_SET1" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "테트포드 망토", itemCode: "T6_CAPEITEM_FW_THETFORD" },
      { slot: "음식", name: "구운 돼지고기", itemCode: "T7_MEAL_ROAST" },
      { slot: "포션", name: "독 포션", itemCode: "T6_POTION_COOLDOWN" },
    ],
    skills: {
      q: "가시 성장 (Q2 - 광역 지속 피해)",
      w: "가시 덤불 (광역 폭딜)",
      e: "영혼의 씨앗 (강력한 자가 회복 2회)",
      passive: "진정 또는 공격적 시전자",
      armor: "메이지 두건(화염 숨결 추가딜) · 용병 재킷 · 병사 부츠",
    },
    tips: [
      "가시 5스택을 유지하면서 평타를 섞어주면 보스 DPS가 크게 올라갑니다.",
      "위험할 때 E를 자신에게 두 번 시전하면 빈사 상태에서도 단숨에 복구할 수 있습니다.",
    ],
    alternatives: [
      "머리: PvP 도주·방어 대비 시 가디언 헬멧",
      "망토: 마나 관리 편의를 원하면 림허스트 망토",
    ],
  },
  {
    id: "avalon-hallowfall-healer",
    title: "할로우폴 아발론·소규모 힐러",
    subtitle: "순간 이동 광역 힐과 무적으로 소규모 교전을 지배",
    content: "avalon",
    contentLabel: "아발론 로드",
    role: "healer",
    roleLabel: "힐러",
    difficulty: "중급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "아발론 로드·소규모 5~7인 파티 6.1~7.2 권장",
    summary:
      "할로우폴의 도약 광역 힐(E)은 아군 회복과 적 넉백을 동시에 수행해, 아발론 로드 좁은 지형 교전과 파란 상자 PvE 모두에서 최상위 성능을 발휘합니다.",
    gear: [
      { slot: "주무기", name: "할로우폴", itemCode: "T6_MAIN_HOLYSTAFF_AVALON" },
      { slot: "보조무기", name: "미스트콜러", itemCode: "T6_OFF_HORN_KEEPER" },
      { slot: "머리", name: "용병 후드", itemCode: "T6_HEAD_LEATHER_SET1" },
      { slot: "갑옷", name: "성직자 로브", itemCode: "T6_ARMOR_CLOTH_SET2" },
      { slot: "신발", name: "성직자 샌들", itemCode: "T6_SHOES_CLOTH_SET2" },
      { slot: "망토", name: "림허스트 망토", itemCode: "T6_CAPEITEM_FW_LYMHURST" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "대형 저항 포션", itemCode: "T7_POTION_STONESKIN" },
    ],
    skills: {
      q: "관대한 치유 (Q1) 또는 신성한 섬광 (Q3)",
      w: "신성한 축복 (단일 방어+힐) 또는 신성한 파동",
      e: "신성한 개입 (도약 광역 힐 + 적 넉백)",
      passive: "아드레날린 추진",
      armor: "용병 후드(정화) · 성직자 로브(무적) · 성직자 샌들(점멸)",
    },
    tips: [
      "E(신성한 개입)는 아군을 맞추면 쿨타임이 대폭 감소하므로 최대한 아군 1명 이상에게 닿게 시전하세요.",
      "적 암살자가 물러 들어오면 성직자 샌들 점멸과 성직자 로브 무적으로 포커싱을 흘려주세요.",
    ],
    alternatives: [
      "보조무기: 힐량 극대화 시 천상의 향로",
      "머리: 파티 전체 정화 필요 시 정화 두건",
    ],
  },

  // ================= 소규모 로밍 =================
  {
    id: "small-bearpaws-gank",
    title: "베어 포 갱킹·소규모 로밍",
    subtitle: "압도적인 탈것 추격력과 출혈 마무리 특화",
    content: "small_scale",
    contentLabel: "소규모 로밍",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "중급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "블랙존 로밍·갱킹 5.1~7.1 권장",
    summary:
      "긴 도약 거리의 E(갈기갈기 찢기)와 왕실 샌들·악령 두건 연계로 도주하는 상대의 탈것을 빠르게 떨어뜨리고 마무리하는 소규모 로밍 핵심 픽입니다.",
    gear: [
      { slot: "주무기", name: "베어 포", itemCode: "T6_2H_DUALAXE_KEEPER" },
      { slot: "머리", name: "악령 두건", itemCode: "T6_HEAD_CLOTH_HELL" },
      { slot: "갑옷", name: "암살자 재킷", itemCode: "T6_ARMOR_LEATHER_SET3" },
      { slot: "신발", name: "왕실 샌들", itemCode: "T6_SHOES_CLOTH_ROYAL" },
      { slot: "망토", name: "언데드 망토", itemCode: "T6_CAPEITEM_UNDEAD" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "독 포션", itemCode: "T6_POTION_COOLDOWN" },
    ],
    skills: {
      q: "분쇄 강타 (Q3)",
      w: "아드레날린 증폭 (추격 이속)",
      e: "갈기갈기 찢기 (장거리 도약 + 광역 출혈)",
      passive: "깊은 상처",
      armor: "악령 두건(상대 신발 퍼지) · 암살자 재킷(매복) · 왕실 샌들(딜+이속)",
    },
    tips: [
      "상대가 신발 질주를 켠 직후 악령 두건으로 퍼지한 뒤 E로 거리를 좁히면 확실하게 잡을 수 있습니다.",
      "소규모 교전에서는 선진입보다 적 힐러나 뒷라인의 이동기가 빠진 순간 E로 파고드는 것이 효과적입니다.",
    ],
    alternatives: [
      "갑옷: 소규모 정면 싸움 비중이 높으면 무법자 재킷",
      "신발: 생존력 우선 시 병사 부츠",
    ],
  },
  {
    id: "small-permafrost-dps",
    title: "퍼마프로스트 프리즘 소규모 폭딜",
    subtitle: "순간 광역 빙결과 폭딜로 한타를 뒤집는 원거리 핵심 딜러",
    content: "small_scale",
    contentLabel: "소규모 로밍",
    role: "ranged",
    roleLabel: "원거리 딜러",
    difficulty: "상급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "5~10인 소규모 교전 6.1~8.1 권장",
    summary:
      "아군 탱커의 클럼프(몹몰이)에 맞춰 즉발 광역 빙결(E)과 Q 연사를 쏟아부어 적 진형을 순식간에 무너뜨리는 소규모·중규모 1티어 마법사입니다.",
    gear: [
      { slot: "주무기", name: "퍼마프로스트 프리즘", itemCode: "T6_2H_ICECRYSTAL_UNDEAD" },
      { slot: "머리", name: "왕실 두건", itemCode: "T6_HEAD_CLOTH_ROYAL" },
      { slot: "갑옷", name: "학자 로브", itemCode: "T6_ARMOR_CLOTH_SET1" },
      { slot: "신발", name: "성직자 샌들", itemCode: "T6_SHOES_CLOTH_SET2" },
      { slot: "망토", name: "모르가나 망토", itemCode: "T6_CAPEITEM_MORGANA" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "대형 저항 포션", itemCode: "T7_POTION_STONESKIN" },
    ],
    skills: {
      q: "얼음 파편 (Q3 - 광역 연사)",
      w: "서리 점멸 (순간 이동·생존)",
      e: "얼음 수정 (광역 기절 + 폭딜)",
      passive: "공격적 시전자",
      armor: "왕실 두건(마나 무소모) · 학자 로브(초고속 시전) · 성직자 샌들(점멸)",
    },
    tips: [
      "모르가나 망토가 E 사용 시 발동되므로 E 직후 Q3를 미친 듯이 연사해 순간 폭딜을 극대화하세요.",
      "W(서리 점멸)와 성직자 샌들 두 개의 이동기를 보유해 포지셔닝 안정성이 매우 높습니다.",
    ],
    alternatives: [
      "갑옷: 생존력 우선 시 성직자 로브",
      "머리: 파티 마나 여유가 있으면 암살자 후드(쿨감)",
    ],
  },

  // ================= ZvZ =================
  {
    id: "zvz-realmbreaker-pierce",
    title: "렐름브레이커 ZvZ 피어스 브롤러",
    subtitle: "적 진형 최대 체력을 깎아 아군 폭딜을 완성하는 핵심 근딜",
    content: "zvz",
    contentLabel: "ZvZ · 대규모",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "중급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "길드 ZvZ 6.1~8.1 (IP 1350+ 권장)",
    summary:
      "아군 탱커의 이니시에이팅 직후 E(여파)로 적 대규모 진형의 최대 체력을 대폭 깎아내려 후속 딜러진이 킬을 쓸어 담게 만드는 ZvZ 필수 피어스 역할입니다.",
    gear: [
      { slot: "주무기", name: "렐름브레이커", itemCode: "T7_2H_AXE_AVALON" },
      { slot: "머리", name: "기사 헬멧", itemCode: "T7_HEAD_PLATE_SET2" },
      { slot: "갑옷", name: "무법자 재킷", itemCode: "T7_ARMOR_LEATHER_HELL" },
      { slot: "신발", name: "성직자 샌들", itemCode: "T7_SHOES_CLOTH_SET2" },
      { slot: "망토", name: "마트록 망토", itemCode: "T7_CAPEITEM_FW_MARTLOCK" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "대형 저항 포션", itemCode: "T7_POTION_STONESKIN" },
    ],
    skills: {
      q: "분쇄 베기 (Q2 - 광역)",
      w: "아드레날린 증폭",
      e: "여파 (광역 최대 체력 감소 + 대미지)",
      passive: "깊은 상처",
      armor: "기사 헬멧(넉백·변위 면역) · 무법자 재킷 · 성직자 샌들(점멸 진입/이탈)",
    },
    tips: [
      "샷콜러의 카운트 '3-2-1'에서 '2' 타이밍에 기사 헬멧을 켜고 진입해 적 방어 탱커의 넉백을 무시하고 E를 꽂으세요.",
      "E를 꽂은 뒤에는 무리하게 깊숙이 남지 말고 성직자 샌들 점멸로 아군 힐 라인으로 복귀하세요.",
    ],
    alternatives: [
      "신발: 점멸 대신 마나·이속 선호 시 학자 샌들",
      "망토: CC 해제가 더 중요하면 포트 스털링 망토",
    ],
  },
  {
    id: "zvz-grovekeeper-tank",
    title: "그로브키퍼 ZvZ 메인 탱커",
    subtitle: "대규모 광역 기절로 한타의 시작을 여는 정통 이니시에이터",
    content: "zvz",
    contentLabel: "ZvZ · 대규모",
    role: "tank",
    roleLabel: "탱커",
    difficulty: "상급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "길드 ZvZ 6.2~8.1 권장",
    summary:
      "긴 도약 후 넓은 범위를 장시간 기절시키는 그로브키퍼 E로 적 딜러·힐러진을 한 번에 묶어 아군 폭딜 각을 만들어주는 ZvZ 정통 메인 탱커입니다.",
    gear: [
      { slot: "주무기", name: "그로브키퍼", itemCode: "T7_2H_RAM_KEEPER" },
      { slot: "머리", name: "기사 헬멧", itemCode: "T7_HEAD_PLATE_SET2" },
      { slot: "갑옷", name: "가디언 아머", itemCode: "T7_ARMOR_PLATE_SET3" },
      { slot: "신발", name: "헌터 신발", itemCode: "T7_SHOES_LEATHER_SET2" },
      { slot: "망토", name: "포트 스털링 망토", itemCode: "T7_CAPEITEM_FW_FORTSTERLING" },
      { slot: "음식", name: "소고기 샌드위치", itemCode: "T8_MEAL_SANDWICH" },
      { slot: "포션", name: "대형 거대화 포션", itemCode: "T7_POTION_REVIVE" },
    ],
    skills: {
      q: "위협의 일격",
      w: "관성 강타 또는 무거운 일격",
      e: "대지 분쇄 (도약 광역 기절)",
      passive: "CC 지속시간 증가",
      armor: "기사 헬멧(변위 면역) · 가디언 아머(적 공격력·이속 감소) · 헌터 신발(CC 증가)",
    },
    tips: [
      "헌터 신발(CC 지속시간 증가)을 켠 뒤 E로 진입하면 기절 시간이 눈에 띄게 길어집니다.",
      "진입 직후 가디언 아머와 거대화 포션을 켜고 아군 본대 쪽으로 천천히 후퇴하세요.",
    ],
    alternatives: [
      "주무기: 몹몰이·클럼프 특화 시 핸드 오브 저스티스 또는 캄란 메이스",
      "갑옷: 적 진형 분쇄 특화 시 심판관 아머",
    ],
  },
  {
    id: "zvz-fallen-healer",
    title: "폴른 스태프 ZvZ 메인 힐러",
    subtitle: "대규모 아군 광역 회복과 정화를 책임지는 ZvZ 핵심 힐러",
    content: "zvz",
    contentLabel: "ZvZ · 대규모",
    role: "healer",
    roleLabel: "힐러",
    difficulty: "중급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "길드 ZvZ 6.1~8.1 권장",
    summary:
      "넓은 범위의 아군을 일괄 회복하고 디버프까지 정화하는 E(구원)로 적의 대규모 이니시에이팅을 버텨내게 만드는 ZvZ 1순위 힐러입니다.",
    gear: [
      { slot: "주무기", name: "폴른 스태프", itemCode: "T7_2H_HOLYSTAFF_HELL" },
      { slot: "머리", name: "용병 후드", itemCode: "T7_HEAD_LEATHER_SET1" },
      { slot: "갑옷", name: "성직자 로브", itemCode: "T7_ARMOR_CLOTH_SET2" },
      { slot: "신발", name: "학자 샌들", itemCode: "T7_SHOES_CLOTH_SET1" },
      { slot: "망토", name: "림허스트 망토", itemCode: "T7_CAPEITEM_FW_LYMHURST" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "대형 저항 포션", itemCode: "T7_POTION_STONESKIN" },
    ],
    skills: {
      q: "신성한 섬광 (Q3 - 광역 힐)",
      w: "신성한 구슬 (Q3와 연계되는 광역 회복)",
      e: "구원 (지연 광역 대량 회복 + 정화)",
      passive: "아드레날린 추진",
      armor: "용병 후드(정화) · 성직자 로브(무적) · 학자 샌들(마나 회복+CC 면역)",
    },
    tips: [
      "E(구원)는 시전 후 발동까지 약간의 지연이 있으므로 적 탱커가 진입하는 순간 아군 클럼프에 미리 깔아두세요.",
      "학자 샌들은 달리는 동안 CC 면역과 마나 회복을 동시에 제공해 리포지셔닝에 최적입니다.",
    ],
    alternatives: [
      "주무기: 이동형 광역 힐 선호 시 블라이트 스태프(자연)",
      "머리: 암살자 견제 대응 시 기사 헬멧",
    ],
  },

  // ================= 오픈월드 파밍 =================
  {
    id: "openworld-nature-budget",
    title: "네이쳐 스태프 초보자 블랙존 파밍",
    subtitle: "4.1 초저예산으로 블랙존 오픈월드 몹을 안정적으로 사냥",
    content: "openworld",
    contentLabel: "오픈월드 파밍",
    role: "solo_pve",
    roleLabel: "솔로 PvE",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "4.1 세팅(약 5만 실버 이하)으로 T6~T7 블랙존 파밍 가능",
    summary:
      "세트 가격이 매우 저렴하면서도 자가 회복과 광역 딜링이 뛰어나, 초보자가 리스크 없이 블랙존 오픈월드 명성작·실버 파밍을 시작하기 가장 좋은 빌드입니다.",
    gear: [
      { slot: "주무기", name: "네이쳐 스태프", itemCode: "T4_MAIN_NATURESTAFF" },
      { slot: "보조무기", name: "횃불", itemCode: "T4_OFF_TORCH" },
      { slot: "머리", name: "학자 두건", itemCode: "T4_HEAD_CLOTH_SET1" },
      { slot: "갑옷", name: "성직자 로브", itemCode: "T4_ARMOR_CLOTH_SET2" },
      { slot: "신발", name: "병사 부츠", itemCode: "T4_SHOES_PLATE_SET1" },
      { slot: "망토", name: "일반 망토", itemCode: "T4_CAPE" },
      { slot: "음식", name: "양배추 수프", itemCode: "T5_MEAL_SOUP" },
      { slot: "포션", name: "독 포션", itemCode: "T4_POTION_COOLDOWN" },
    ],
    skills: {
      q: "가시 성장 (Q2)",
      w: "가시 덤불 (광역 피해)",
      e: "생명의 순환 (광역 피해 + 아군/자신 회복)",
      passive: "진정",
      armor: "학자 두건(방어+마나 회복) · 성직자 로브(무적) · 병사 부츠(도주/이동)",
    },
    tips: [
      "오픈월드 몹 3~5마리를 모은 뒤 Q2를 깔고 E를 터뜨리면 광역 피해와 회복이 동시에 들어갑니다.",
      "장비 가격이 매우 저렴하므로 블랙존에서 몹 10마리만 잡아도 장비 본전을 뽑고 시작할 수 있습니다.",
    ],
    alternatives: [
      "주무기: 보스 사냥 위주라면 드루이드 스태프",
      "음식: 전투 중 흡혈을 원하면 구운 돼지고기",
    ],
  },

  // ================= 헬게이트 =================
  {
    id: "hellgate-lifetouch-2v2",
    title: "라이프터치 스태프 2v2 헬게이트 힐러",
    subtitle: "강력한 단일 케어와 높은 생존력의 2v2 정석 힐러",
    content: "hellgate",
    contentLabel: "헬게이트",
    role: "healer",
    roleLabel: "힐러",
    difficulty: "중급",
    budget: "표준 (6.1~7.1)",
    tierGuide: "2v2 헬게이트(치명/비치명) 6.1~7.1 권장",
    summary:
      "짧은 쿨다운의 E(신성한 손길) 정화·집중 회복과 순수의 로브 넉백으로 2v2 헬게이트에서 파트너 딜러를 철벽처럼 지켜내는 정석 힐러입니다.",
    gear: [
      { slot: "주무기", name: "라이프터치 스태프", itemCode: "T6_MAIN_HOLYSTAFF_MORGANA" },
      { slot: "보조무기", name: "미스트콜러", itemCode: "T6_OFF_HORN_KEEPER" },
      { slot: "머리", name: "왕실 헬멧", itemCode: "T6_HEAD_PLATE_ROYAL" },
      { slot: "갑옷", name: "순수의 로브", itemCode: "T6_ARMOR_CLOTH_AVALON" },
      { slot: "신발", name: "성직자 샌들", itemCode: "T6_SHOES_CLOTH_SET2" },
      { slot: "망토", name: "림허스트 망토", itemCode: "T6_CAPEITEM_FW_LYMHURST" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "대형 에너지 포션", itemCode: "T6_POTION_ENERGY" },
    ],
    skills: {
      q: "관대한 치유 (Q1)",
      w: "신성한 광선 (집중 단일 힐)",
      e: "신성한 손길 (CC 면역·정화 + 빠른 채널링 힐)",
      passive: "아드레날린 추진",
      armor: "왕실 헬멧(아군 콤보 보조 기절) · 순수의 로브(밀쳐내기) · 성직자 샌들",
    },
    tips: [
      "E는 시전 시 대상의 기절·침묵을 풀어주므로 파트너가 적 CC에 묶였을 때 즉각 사용해 콤보를 끊으세요.",
      "적 근딜이 힐러를 집중 공략할 때 순수의 로브로 밀쳐내고 W 힐 각을 다시 잡으세요.",
    ],
    alternatives: [
      "갑옷: 가성비 세팅 시 성직자 로브",
      "머리: 상대 버프 해제 필요 시 악령 두건",
    ],
  },

  // ================= 갱킹 · 탈것 사냥 =================
  {
    id: "ganking-doublebladed",
    title: "더블 블레이디드 스태프 추격 갱커",
    subtitle: "알비온 최상위 기동성과 무한 슬로우·기절로 탈것을 잡아내는 갱킹 핵심",
    content: "ganking",
    contentLabel: "갱킹 · 탈것 사냥",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "블랙존/레드존 갱킹 4.1~6.1 가성비 세팅",
    summary:
      "긴 사거리의 W(기절 돌진)와 E(도약)로 도주하는 대상의 앞을 끊고, 악령 두건 퍼지와 헌터 신발 CC 연장 효과를 결합해 확실하게 탈것에서 떨어뜨립니다.",
    gear: [
      { slot: "주무기", name: "더블 블레이디드 스태프", itemCode: "T6_2H_DOUBLEBLADEDSTAFF" },
      { slot: "머리", name: "악령 두건", itemCode: "T6_HEAD_CLOTH_HELL" },
      { slot: "갑옷", name: "암살자 재킷", itemCode: "T6_ARMOR_LEATHER_SET3" },
      { slot: "신발", name: "헌터 신발", itemCode: "T6_SHOES_LEATHER_SET2" },
      { slot: "망토", name: "언데드 망토", itemCode: "T6_CAPEITEM_UNDEAD" },
      { slot: "음식", name: "돼지고기 오믈렛 (재사용 대기시간 감소)", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "독 포션", itemCode: "T6_POTION_COOLDOWN" },
    ],
    skills: {
      q: "수레바퀴 (이속·슬로우)",
      w: "기절 돌진 (W - 긴 사거리 추격)",
      e: "도약 강타 (장거리 점프 + 감속)",
      passive: "기절·CC 지속시간 증가",
      armor: "악령 두건(상대 신발 버프 제거) · 암살자 재킷(매복) · 헌터 신발(CC 연장)",
    },
    tips: [
      "상대가 탈것에서 내린 직후 신발 질주를 켤 때까지 악령 두건을 아껴두었다가 즉시 지워주세요.",
      "단독 딜보다는 파티 갱킹에서 발목을 묶는 캐치 역할로 최고의 효율을 발휘합니다.",
    ],
    alternatives: [
      "갑옷: 갱킹 딜 보강 시 추적자 재킷 또는 그레이브가드 아머(끌어오기)",
      "신발: 빠른 합류·추격 우선 시 병사 부츠",
    ],
  },
  {
    id: "ganking-claws",
    title: "클로 (Claws) 1인·소규모 속박 갱커",
    subtitle: "강력한 제압 속박(E)과 출혈로 탈것을 순식간에 터뜨리는 전통 갱커",
    content: "ganking",
    contentLabel: "갱킹 · 탈것 사냥",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "4.1~6.1 저예산 갱킹 파티 핵심 픽",
    summary:
      "E(내장 파열)의 긴 채널링 속박으로 상대 발을 완전히 묶고, 그레이브가드 아머 사슬로 다시 끌어와 탈출을 원천 봉쇄하는 갱킹 특화 빌드입니다.",
    gear: [
      { slot: "주무기", name: "클로", itemCode: "T6_2H_CLAWPAIR" },
      { slot: "머리", name: "악령 두건", itemCode: "T6_HEAD_CLOTH_HELL" },
      { slot: "갑옷", name: "그레이브가드 아머", itemCode: "T6_ARMOR_PLATE_UNDEAD" },
      { slot: "신발", name: "헌터 신발", itemCode: "T6_SHOES_LEATHER_SET2" },
      { slot: "망토", name: "데몬 망토", itemCode: "T6_CAPEITEM_DEMON" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "독 포션", itemCode: "T6_POTION_COOLDOWN" },
    ],
    skills: {
      q: "치명적 일격 (Q2 - 추격 대시)",
      w: "그림자 검기 (순간 이동 속박)",
      e: "내장 파열 (강력한 채널링 속박 + 지속 피해)",
      passive: "깊은 상처",
      armor: "악령 두건(퍼지) · 그레이브가드 아머(사슬 끌어오기) · 헌터 신발",
    },
    tips: [
      "E 시전 직전에 데몬 망토가 터지면 속박된 대상 발밑에 용암 장판이 풀히트합니다.",
      "상대가 도주기를 쓰면 그레이브가드 아머 사슬로 끌어당겨 아군 갱커들이 합류할 시간을 벌어주세요.",
    ],
    alternatives: [
      "갑옷: 은신 매복 선호 시 암살자 재킷",
      "망토: 가성비 세팅 시 테트포드 망토",
    ],
  },

  // ================= 수정 아레나 (5v5) =================
  {
    id: "arena-cursed-dps",
    title: "커스드 스태프 5v5 수정 아레나 압박 딜러",
    subtitle: "거점 싸움에서 4스택 폭딜과 방깎으로 적 힐러를 말려 죽이는 정석",
    content: "crystal_arena",
    contentLabel: "수정 아레나 (5v5)",
    role: "ranged",
    roleLabel: "원거리 딜러",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "아레나 IP 보정 적용 — 4.1~6.1 세팅으로 충분",
    summary:
      "거점 교전이 잦은 5v5 수정 아레나에서 방어구 관통(W)과 저주 4스택 E(죽음의 저주)로 적 탱커·근딜을 녹이며 힐러의 정화 쿨타임을 강제로 빼내는 빌드입니다.",
    gear: [
      { slot: "주무기", name: "커스드 스태프", itemCode: "T6_MAIN_CURSEDSTAFF" },
      { slot: "보조무기", name: "미스트콜러", itemCode: "T6_OFF_HORN_KEEPER" },
      { slot: "머리", name: "가디언 헬멧", itemCode: "T6_HEAD_PLATE_SET3" },
      { slot: "갑옷", name: "성직자 로브", itemCode: "T6_ARMOR_CLOTH_SET2" },
      { slot: "신발", name: "성직자 샌들", itemCode: "T6_SHOES_CLOTH_SET2" },
      { slot: "망토", name: "림허스트 망토", itemCode: "T6_CAPEITEM_FW_LYMHURST" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "대형 거대화 포션", itemCode: "T7_POTION_REVIVE" },
    ],
    skills: {
      q: "사악한 낫 (Q3 - 광역 스택)",
      w: "방어구 관통 (광역 방깎 장판)",
      e: "죽음의 저주 (4스택 시 폭발적인 단일 딜)",
      passive: "광란",
      armor: "가디언 헬멧(아군 보호막+도트 해제) · 성직자 로브 · 성직자 샌들",
    },
    tips: [
      "아군 딜러와 타겟을 맞춰 방어구 관통(W) 위에 E를 터뜨리면 적 힐러가 케어하기 어렵습니다.",
      "가디언 헬멧은 본인뿐 아니라 주변 아군의 출혈·저주 도트도 지워주므로 5v5에서 매우 강력합니다.",
    ],
    alternatives: [
      "주무기: 광역 압박 극대화 시 데모닉 스태프 (치유 감소)",
      "보조무기: 생존 중시 시 방패",
    ],
  },

  // ================= 세력전 · 도적 습격 =================
  {
    id: "faction-longbow-bandit",
    title: "롱보우 세력전 · 도적 습격 가성비 폭딜",
    subtitle: "저예산으로 대량의 세력 포인트와 킬 어시스트를 쓸어 담는 장거리 화력",
    content: "faction",
    contentLabel: "세력전 · 도적 습격",
    role: "ranged",
    roleLabel: "원거리 딜러",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "레드존 도적 습격 4.1~5.1 / 옐로존 6.1~8.1",
    summary:
      "짧은 쿨다운의 광역 화살비(E)로 전초기지 공성 및 대규모 팩션 교전에서 안전하게 최상위 딜량과 세력 포인트를 챙기는 국민 팩션전 빌드입니다.",
    gear: [
      { slot: "주무기", name: "롱보우", itemCode: "T6_2H_LONGBOW" },
      { slot: "머리", name: "기사 헬멧", itemCode: "T6_HEAD_PLATE_SET2" },
      { slot: "갑옷", name: "성직자 로브", itemCode: "T6_ARMOR_CLOTH_SET2" },
      { slot: "신발", name: "학자 샌들", itemCode: "T6_SHOES_CLOTH_SET1" },
      { slot: "망토", name: "포트 스털링 망토", itemCode: "T6_CAPEITEM_FW_FORTSTERLING" },
      { slot: "음식", name: "소고기 스튜", itemCode: "T8_MEAL_STEW" },
      { slot: "포션", name: "대형 저항 포션", itemCode: "T7_POTION_STONESKIN" },
    ],
    skills: {
      q: "다중 사격 (Q2)",
      w: "폭발 화살 (W - 광역 추가딜)",
      e: "화살비 (짧은 쿨다운 광역 폭딜)",
      passive: "관통 화살",
      armor: "기사 헬멧(넉백 면역) · 성직자 로브(무적+딜증) · 학자 샌들(마나·CC면역)",
    },
    tips: [
      "성직자 로브가 발동된 직후 W(폭발 화살) → E(화살비)를 적 본대 클럼프에 꽂으면 딜량이 폭발합니다.",
      "레드존 도적 습격에서는 4.1~5.1 저예산으로 부담 없이 참여해도 세력 포인트 효율이 매우 높습니다.",
    ],
    alternatives: [
      "갑옷: 극딜 세팅 시 드루이드 로브 또는 왕실 로브",
      "주무기: 기동성·단기 폭딜 선호 시 배드온 활 또는 스파이크 건틀릿",
    ],
  },

  // ================= 아발론 엘리트 레이드 =================
  {
    id: "ava-raid-great-arcane",
    title: "그레이트 아케인 20인 아발론 레이드 서포터",
    subtitle: "시간 정지(E)로 보스 즉사 패턴을 무력화하는 20인 레이드 필수 역할",
    content: "avalon_raid",
    contentLabel: "아발론 엘리트 레이드",
    role: "tank",
    roleLabel: "탱커",
    difficulty: "상급",
    budget: "고투자 (8.1+)",
    tierGuide: "T6~T8 아발론 엘리트 던전 7.1~8.3 권장",
    summary:
      "그레이트 아케인의 E(시간 정지)로 보스의 위험한 광역 패턴을 끊고 아군을 보호하며, 암살자 후드로 쿨타임을 돌려 레이드 안정성을 책임지는 핵심 서포터입니다.",
    gear: [
      { slot: "주무기", name: "그레이트 아케인 스태프", itemCode: "T8_2H_ARCANESTAFF" },
      { slot: "머리", name: "암살자 후드", itemCode: "T8_HEAD_LEATHER_SET3" },
      { slot: "갑옷", name: "가디언 아머", itemCode: "T8_ARMOR_PLATE_SET3" },
      { slot: "신발", name: "끈기의 신발", itemCode: "T8_SHOES_LEATHER_AVALON" },
      { slot: "망토", name: "마트록 망토", itemCode: "T8_CAPEITEM_FW_MARTLOCK" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "진정 포션", itemCode: "T5_POTION_MOB_RESET" },
    ],
    skills: {
      q: "마력 보호막 (탱커 보호)",
      w: "수수께끼의 광선 또는 정화 구체",
      e: "시간 정지 (보스/적 패턴 정지 및 버프 해제)",
      passive: "시전 속도 증가",
      armor: "암살자 후드(쿨감 명상) · 가디언 아머(피해 감소 오라) · 끈기의 신발",
    },
    tips: [
      "레이드 리더의 콜에 맞춰 보스 광역기 직전에 E(시간 정지)를 정확히 깔아야 파티 전멸을 막을 수 있습니다.",
      "스킬 사용 후에는 즉시 암살자 후드(명상)로 E 쿨타임을 줄여 다음 패턴을 대비하세요.",
    ],
    alternatives: [
      "갑옷: 공격 버프 지원 시 왕실 재킷 (파티 쿨감 오라)",
      "신발: 마나 관리 시 학자 샌들",
    ],
  },

  // ================= HCE (하드코어 원정) =================
  {
    id: "hce-light-crossbow",
    title: "경량 크로스보우 HCE 메인 딜러",
    subtitle: "사망 손실 없는 고단계 HCE에서 최상위 단일·광역 DPS를 뽑는 정석",
    content: "hce",
    contentLabel: "HCE (하드코어 원정)",
    role: "ranged",
    roleLabel: "원거리 딜러",
    difficulty: "중급",
    budget: "고투자 (8.1+)",
    tierGuide: "HCE 10~18단계 8.3~8.4 걸작(MP) 권장",
    summary:
      "폭발 볼트(E)와 패시브(Q 쿨타임 초기화) 연계, 왕실 재킷·크립트캔들의 압도적 딜 증폭으로 HCE 고단계 타임어택을 책임지는 대표 메인 딜러입니다.",
    gear: [
      { slot: "주무기", name: "경량 크로스보우", itemCode: "T8_MAIN_1HCROSSBOW" },
      { slot: "보조무기", name: "크립트캔들", itemCode: "T8_OFF_LAMP_UNDEAD" },
      { slot: "머리", name: "왕실 두건", itemCode: "T8_HEAD_CLOTH_ROYAL" },
      { slot: "갑옷", name: "드루이드 로브", itemCode: "T8_ARMOR_CLOTH_KEEPER" },
      { slot: "신발", name: "왕실 신발", itemCode: "T8_SHOES_LEATHER_ROYAL" },
      { slot: "망토", name: "카엘레온 망토", itemCode: "T8_CAPEITEM_FW_CAERLEON" },
      { slot: "음식", name: "돼지고기 오믈렛", itemCode: "T7_MEAL_OMELETTE" },
      { slot: "포션", name: "독 포션", itemCode: "T8_POTION_COOLDOWN" },
    ],
    skills: {
      q: "폭발 볼트 (Q2 - 광역)",
      w: "쇠뇌 사격 (방어력 감소)",
      e: "폭발 사격 (지연 광역 폭딜)",
      passive: "숙련된 사수 (스킬 4회마다 Q 즉시 초기화)",
      armor: "왕실 두건(무한 마나) · 드루이드 로브(스택 딜증) · 왕실 신발(회피 무적)",
    },
    tips: [
      "드루이드 로브 스택을 쌓으면서 카엘레온 망토 Q 2연타 + 패시브 Q 초기화를 돌리면 폭발적인 DPS가 유지됩니다.",
      "HCE는 장비 파손 위험이 없지만 수리비가 크므로 왕실 신발 무적 구르기로 보스 즉사기를 반드시 회피하세요.",
    ],
    alternatives: [
      "주무기: 광역 폭딜 특화 시 볼트캐스터 또는 섀도우콜러(방깎)",
      "갑옷: 파티 쿨감 지원 시 왕실 재킷",
    ],
  },

  // ================= 추적 사냥 =================
  {
    id: "tracking-battleaxe-duo",
    title: "배틀액스 추적 사냥 솔로·소규모 세팅",
    subtitle: "빠른 보스 처치와 블랙존 PvP 대응력을 동시에 챙긴 추적 정석",
    content: "tracking",
    contentLabel: "추적 사냥",
    role: "melee",
    roleLabel: "근접 딜러",
    difficulty: "입문",
    budget: "표준 (6.1~7.1)",
    tierGuide: "1~4인 블랙존/레드존 추적 5.1~7.1 권장",
    summary:
      "추적 보스(표범·늑대인간·골렘 등)를 빠르게 잡으면서도, 추적 도중 마주치는 적 플레이어와의 1v1·소규모 교전까지 밀리지 않는 만능 추적 세팅입니다.",
    gear: [
      { slot: "주무기", name: "배틀액스", itemCode: "T6_MAIN_AXE" },
      { slot: "보조무기", name: "미스트콜러", itemCode: "T6_OFF_HORN_KEEPER" },
      { slot: "머리", name: "가디언 헬멧", itemCode: "T6_HEAD_PLATE_SET3" },
      { slot: "갑옷", name: "용병 재킷", itemCode: "T6_ARMOR_LEATHER_SET1" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "테트포드 망토", itemCode: "T6_CAPEITEM_FW_THETFORD" },
      { slot: "음식", name: "구운 돼지고기", itemCode: "T7_MEAL_ROAST" },
      { slot: "포션", name: "독 포션", itemCode: "T6_POTION_COOLDOWN" },
    ],
    skills: {
      q: "분쇄 강타 (Q3)",
      w: "아드레날린 증폭",
      e: "피의 산적 (출혈 회복 + 추격)",
      passive: "깊은 상처",
      armor: "가디언 헬멧(도트 해제·즉시 탑승 보호막) · 용병 재킷 · 병사 부츠",
    },
    tips: [
      "가디언 헬멧 보호막을 켜면 몹이나 적의 출혈 도트를 지우고 즉시 탈것에 탑승해 도주할 수 있습니다.",
      "추적 보스 체력이 절반 이하로 내려갈 때 적 갱커가 난입하는 경우가 많으니 항상 탈출 각을 확인하세요.",
    ],
    alternatives: [
      "주무기: 솔로 보스 안정성 최우선 시 드루이드 스태프",
      "보조무기: 가성비 세팅 시 횃불",
    ],
  },

  // ================= 솔로 던전 =================
  {
    id: "solo-dungeon-greataxe",
    title: "그레이트액스 초고속 솔로 던전",
    subtitle: "회오리(E) 한 바퀴로 던전 방을 쓸어버리는 초보자 최강 클리어 속도",
    content: "solo_dungeon",
    contentLabel: "솔로 던전",
    role: "solo_pve",
    roleLabel: "솔로 PvE",
    difficulty: "입문",
    budget: "저예산 (4.1~5.1)",
    tierGuide: "T5~T8 솔로 던전 4.2~6.1 권장",
    summary:
      "그레이트액스의 이동형 광역 회오리(E)와 추적자 재킷의 광역 번개로 솔로 던전 일반 몹을 최단 시간 내에 정리하는 초보자 친화 파밍 빌드입니다.",
    gear: [
      { slot: "주무기", name: "그레이트액스", itemCode: "T6_2H_AXE" },
      { slot: "머리", name: "학자 두건", itemCode: "T6_HEAD_CLOTH_SET1" },
      { slot: "갑옷", name: "추적자 재킷", itemCode: "T6_ARMOR_LEATHER_MORGANA" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "테트포드 망토", itemCode: "T6_CAPEITEM_FW_THETFORD" },
      { slot: "음식", name: "양배추 수프", itemCode: "T5_MEAL_SOUP" },
      { slot: "포션", name: "독 포션", itemCode: "T6_POTION_COOLDOWN" },
    ],
    skills: {
      q: "분쇄 강타 (Q3)",
      w: "아드레날린 증폭",
      e: "회오리바람 (이동형 광역 연타)",
      passive: "깊은 상처",
      armor: "학자 두건(마나 수급) · 추적자 재킷(광역 번개) · 병사 부츠",
    },
    tips: [
      "추적자 재킷을 켠 상태에서 E(회오리바람)를 돌면 일반 몹 무리가 3초 안에 정리됩니다.",
      "비전투 시 체력 회복을 위해 양배추 수프나 생선 음식을 먹으면 물약 없이도 연속 클리어가 가능합니다.",
    ],
    alternatives: [
      "갑옷: 보스전 유지력이 부족하면 용병 재킷",
      "주무기: 단일 보스전 속도 중시 시 볼트캐스터 또는 배틀액스",
    ],
  },

  // ================= 채집 · 탈출 =================
  {
    id: "gathering-bloodletter-escape",
    title: "블러드레터 채집 · 생존 탈출 세팅",
    subtitle: "갱커의 추격을 따돌리고 고티어 자원을 안전하게 귀환시키는 표준 세팅",
    content: "gathering",
    contentLabel: "채집 · 탈출",
    role: "solo_pve",
    roleLabel: "솔로 PvE",
    difficulty: "입문",
    budget: "표준 (6.1~7.1)",
    tierGuide: "T6~T8 해당 자원 채집 장비 + 4.1~6.1 블러드레터",
    summary:
      "블러드레터의 Q·W·E 3중 이동기와 포트 스털링 망토(CC 자동 해제), 암살자 재킷의 은신과 가디언 헬멧의 보호막 스킬을 조합해 블랙존·아발론 갱커로부터 살아남는 필수 채집 세팅입니다.",
    gear: [
      { slot: "주무기", name: "블러드레터", itemCode: "T6_MAIN_RAPIER_MORGANA" },
      { slot: "보조무기", name: "미스트콜러", itemCode: "T6_OFF_HORN_KEEPER" },
      { slot: "머리", name: "가디언 헬멧", itemCode: "T6_HEAD_PLATE_SET3" },
      { slot: "갑옷", name: "암살자 재킷 (매복 은신)", itemCode: "T6_ARMOR_LEATHER_SET3" },
      { slot: "신발", name: "광부 작업화 (도주 가속)", itemCode: "T6_SHOES_GATHERER_ORE" },
      { slot: "망토", name: "포트 스털링 망토", itemCode: "T6_CAPEITEM_FW_FORTSTERLING" },
      { slot: "음식", name: "돼지고기 파이 (채집량+무게)", itemCode: "T7_MEAL_PIE" },
      { slot: "포션", name: "투명 포션", itemCode: "T8_POTION_CLEANSE" },
    ],
    skills: {
      q: "치명적 일격 (Q2 - 짧은 대시)",
      w: "돌진 베기 (W - 장거리 이동)",
      e: "폐 찌르기 (장거리 탈출 대시)",
      passive: "이동 속도 또는 쿨타임 감소",
      armor: "암살자 재킷(매복) · 광부 작업화(120% 고속 도주) · 포트 스털링 망토(CC 해제)",
    },
    tips: [
      "광부 작업화 도주를 켠 직후 투명 포션을 마시면 갱커의 퍼지를 피하고 화면 밖으로 안전하게 이탈할 수 있습니다.",
      "탈것에서 내릴 때 항상 탈것 바로 옆에 서서 적이 화면 끝에 보이자마자 탑승하는 습관이 가장 중요합니다.",
    ],
    alternatives: [
      "주무기: 초저예산 탈출용으로 더블 블레이디드 스태프",
      "망토: 탈것에서 떨어진 뒤 생존 우선 시 언데드 망토",
    ],
  },

  // ================= 운송 · 암시장 밀수 =================
  {
    id: "transport-carleon-safe",
    title: "칼레온 암시장 · 레드존 안전 운송 세팅",
    subtitle: "강력한 방어력·CC 면역·도트 해제로 갱킹을 뚫고 통과하는 운송 정석",
    content: "transport",
    contentLabel: "운송 · 암시장 밀수",
    role: "tank",
    roleLabel: "탱커",
    difficulty: "입문",
    budget: "표준 (6.1~7.1)",
    tierGuide: "장비 방어력이 탈것 방어력에 합산 — 6.1~8.1 판금+포트 스털링 망토",
    summary:
      "알비온에서는 착용한 장비의 방어력과 최대 체력이 탈것에도 일부 적용됩니다. 판금 방어력 + 포트 스털링 망토 + 투명 포션으로 레드존 갱커를 뚫고 칼레온까지 안전하게 운송합니다.",
    gear: [
      { slot: "주무기", name: "더블 블레이디드 스태프", itemCode: "T6_2H_DOUBLEBLADEDSTAFF" },
      { slot: "머리", name: "가디언 헬멧", itemCode: "T6_HEAD_PLATE_SET3" },
      { slot: "갑옷", name: "기사 아머 (바람의 벽)", itemCode: "T6_ARMOR_PLATE_SET2" },
      { slot: "신발", name: "병사 부츠", itemCode: "T6_SHOES_PLATE_SET1" },
      { slot: "망토", name: "포트 스털링 망토", itemCode: "T6_CAPEITEM_FW_FORTSTERLING" },
      { slot: "음식", name: "돼지고기 파이 (최대 무게 증가)", itemCode: "T7_MEAL_PIE" },
      { slot: "포션", name: "대형 거대화 포션", itemCode: "T7_POTION_REVIVE" },
    ],
    skills: {
      q: "수레바퀴",
      w: "기절 돌진 (이탈 이동)",
      e: "도약 강타 (장거리 점프)",
      passive: "방어력 증가 (판금 패시브)",
      armor: "가디언 헬멧(보호막) · 기사 아머(바람의 벽으로 갱커 차단) · 포트 스털링 망토",
    },
    tips: [
      "반드시 과적(100% 초과)이 되지 않도록 돼지고기 파이를 먹고, 가방 무게에 여유를 두세요 (탈것에서 떨어졌을 때 움직일 수 있어야 함).",
      "도적 습격(Bandit Assault) 타이밍에 아군 팩션 대열과 함께 레드존을 통과하면 암시장 운송 생존율이 극대화됩니다.",
    ],
    alternatives: [
      "주무기: 블러드레터 + 미스트콜러 (탈것 격추 시 3중 이동기 이탈)",
      "신발: 광부 작업화 + 투명 포션 콤보",
    ],
  },
];
