export const servers = {
  asia: { label: "아시아", code: "as", utcHour: 23 },
  europe: { label: "유럽", code: "eu", utcHour: 10 },
  americas: { label: "아메리카", code: "na", utcHour: 10 },
} as const;
export type ServerKey = keyof typeof servers;
export function sourceUrl(server: ServerKey) {
  return "https://albionbutler.com/bonuses/" + servers[server].code;
}
export type TodayBonuses = {
  production: string[];
  events: string[];
  expires: number;
};
