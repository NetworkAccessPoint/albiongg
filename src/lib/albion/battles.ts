// Fictional two-sided engagements, independent of the 14-day aggregate.
export const guild = "Ironbound Vanguard";
export const player = "KaelenVane";
export const profilePath = "/characters/asia/KaelenVane";

type Kill = [time: string, killer: string, victim: string, fame: number];
type Battle = {
  id: string;
  date: string;
  enemy: string;
  allies: string[];
  rivals: string[];
  weapon: string;
  events: Kill[];
};

export const battles: Battle[] = [
  {
    id: "iron-318",
    date: "2026.03.18",
    enemy: "Ashen Wolves",
    allies: [player, "Rowan", "Mira", "Oak"],
    rivals: ["Ash", "Fen", "Rune", "Lyn", "Grey"],
    weapon: "전투도끼",
    events: [
      ["18:36:12", player, "Ash", 214300],
      ["18:36:55", "Fen", "Oak", 185000],
      ["18:37:26", "Rowan", "Rune", 312500],
      ["18:38:40", player, "Fen", 257200],
      ["18:40:00", "Mira", "Grey", 115000],
    ],
  },
  {
    id: "iron-317",
    date: "2026.03.17",
    enemy: "Red Meridian",
    allies: [player, "Mira", "Oak"],
    rivals: ["Sol", "Flint", "Nox", "Kite"],
    weapon: "곰발바닥",
    events: [
      ["23:18:05", "Sol", "Mira", 314000],
      ["23:19:10", player, "Flint", 213500],
      ["23:20:00", "Kite", player, 328000],
      ["23:20:25", "Sol", "Oak", 159000],
    ],
  },
  {
    id: "iron-315",
    date: "2026.03.15",
    enemy: "Silver Oath",
    allies: [player, "Rowan", "Oak", "Mira", "Elin"],
    rivals: ["Iris", "Glen", "Dawn", "Hale", "Rook"],
    weapon: "전투도끼",
    events: [
      ["20:14:30", "Elin", "Hale", 125000],
      ["20:14:43", "Iris", "Rowan", 170000],
      ["20:15:04", "Dawn", player, 241000],
      ["20:16:18", "Oak", "Rook", 292000],
    ],
  },
];

export function stats(battle: Battle, members: string[]) {
  const kills = battle.events.filter(([, killer]) => members.includes(killer));
  return {
    kills: kills.length,
    deaths: battle.events.filter(([, , victim]) => members.includes(victim))
      .length,
    fame: kills.reduce((sum, event) => sum + event[3], 0),
  };
}

export function battleGoal(battle: Battle) {
  const team = stats(battle, battle.allies);
  const me = stats(battle, [player]);
  const describe = (members: string[]) => {
    const { label, lineup } = composition(battle, members);
    return label + " (" + lineup.map((entry) => entry.weapon).join(", ") + ")";
  };
  return `${battle.date} ${battle.enemy} 상대 ${battle.allies.length} 대 ${battle.rivals.length} 로밍에서 우리 길드는 ${team.kills}킬 ${team.deaths}데스, 저는 ${battle.weapon} 사용 중 ${me.kills}킬 ${me.deaths}데스를 기록했어요. 다음 교전에서 ${me.deaths ? "생존력을 높일" : "추격에 유리한"} 빌드와 운영법을 알려주세요. 아군 구성은 ${describe(battle.allies)}, 상대는 ${describe(battle.rivals)}입니다.`;
}

// Explicit demo roster snapshots include players without kill participation.
const roster: Record<string, [string, string]> = {
  Rowan: ["카빙 소드", "근접"],
  Mira: ["그레이트 홀리 스태프", "힐러"],
  Oak: ["인큐버스 메이스", "탱커"],
  Elin: ["아케인 스태프", "지원"],
  Ash: ["클레이모어", "근접"],
  Fen: ["워보우", "원거리"],
  Rune: ["그레이트 액스", "근접"],
  Lyn: ["자연의 지팡이", "힐러"],
  Grey: ["헤비 메이스", "탱커"],
  Sol: ["브림스톤 스태프", "원거리"],
  Flint: ["그레이트 해머", "탱커"],
  Nox: ["신성 지팡이", "힐러"],
  Kite: ["저주받은 지팡이", "원거리"],
  Iris: ["곰발바닥", "근접"],
  Glen: ["그레이트 홀리 스태프", "힐러"],
  Dawn: ["롱보우", "원거리"],
  Hale: ["헤비 메이스", "탱커"],
  Rook: ["아케인 스태프", "지원"],
};

export function composition(b: Battle, members: string[]) {
  const lineup = members.map((name) => {
    const [weapon, role] =
      name === player
        ? [b.weapon, "근접"]
        : (roster[name] ?? ["미확인", "미확인"]);
    return { name, weapon, role };
  });
  const counts = new Map<string, number>();
  for (const { role } of lineup) counts.set(role, (counts.get(role) ?? 0) + 1);
  const label = Array.from(counts, ([role, n]) => role + " " + n).join(" · ");
  return { lineup, counts, label };
}

export function matchup(b: Battle) {
  const ours = composition(b, b.allies).counts;
  const theirs = composition(b, b.rivals).counts;
  const ranged = theirs.get("원거리") ?? 0;
  if (ranged >= 2 && !ours.has("원거리"))
    return "상대 원거리 딜러가 2명 이상입니다. 엄폐물로 시야를 끊고 탱커의 진입에 맞춰 한 명을 집중하세요.";
  if (ours.has("지원") && theirs.has("지원"))
    return "양쪽 모두 지원과 힐러가 있습니다. 상대 보호 스킬을 먼저 유도한 뒤 두 번째 진입에 화력을 모으세요.";
  return "아군은 근접 공격 중심입니다. 추격 중 힐러 사거리에서 벗어나지 않도록 복귀할 이동기를 남기세요.";
}
