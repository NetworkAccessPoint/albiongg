import weaponNames from "./weapons-ko.json";
import { z } from "zod";
import type { AlbionRegion } from "./types";

export const regions = { asia: "아시아", europe: "유럽", americas: "아메리카" };
const hosts = {
  asia: "gameinfo-sgp",
  europe: "gameinfo-ams",
  americas: "gameinfo",
};
const id = z.string().regex(/^[a-zA-Z0-9_-]+$/);
const item = z
  .object({ Type: z.string(), Quality: z.number().nullish() })
  .nullish();
const equipment = z.object({
  MainHand: item,
  OffHand: item,
  Head: item,
  Armor: item,
  Shoes: item,
  Cape: item,
  Bag: item,
  Mount: item,
  Food: item,
  Potion: item,
});
export type Equipment = z.infer<typeof equipment>;
const player = z.object({
  Id: id,
  Name: z.string(),
  GuildName: z.string().nullish(),
  GuildId: z.string().nullish(),
  AllianceName: z.string().nullish(),
  KillFame: z.number().nullish(),
  DeathFame: z.number().nullish(),
  Equipment: equipment.nullish(),
  AverageItemPower: z.number().nullish(),
  DamageDone: z.number().nullish(),
  SupportHealingDone: z.number().nullish(),
});
const event = z.object({
  EventId: z.number().int().positive(),
  BattleId: z.number().int().nullish(),
  TimeStamp: z.string().datetime({ offset: true }),
  TotalVictimKillFame: z.number().nullish(),
  Killer: player,
  Victim: player,
  Participants: z.array(player).nullish(),
  GroupMembers: z.array(player).nullish(),
});
export type KillEvent = z.infer<typeof event>;
export type Fighter = z.infer<typeof player>;

const numOrZero = z.number().nullish().transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : 0));

const playerDetailSchema = z.object({
  Id: id,
  Name: z.string(),
  GuildId: z.string().nullish(),
  GuildName: z.string().nullish(),
  AllianceName: z.string().nullish(),
  KillFame: numOrZero,
  DeathFame: numOrZero,
  FameRatio: z.number().nullish(),
  LifetimeStatistics: z
    .object({
      PvE: z
        .object({
          Total: numOrZero,
          Royal: numOrZero,
          Outlands: numOrZero,
          Avalon: numOrZero,
          Hellgate: numOrZero,
          CorruptedDungeon: numOrZero,
          Mists: numOrZero,
        })
        .nullish(),
      Gathering: z
        .object({
          All: z
            .object({
              Total: numOrZero,
              Royal: numOrZero,
              Outlands: numOrZero,
              Avalon: numOrZero,
            })
            .nullish(),
        })
        .nullish(),
      Crafting: z
        .object({
          Total: numOrZero,
        })
        .nullish(),
      FarmingFame: numOrZero,
      FishingFame: numOrZero,
    })
    .nullish(),
});

export type PlayerDetail = z.output<typeof playerDetailSchema>;

async function request<T>(
  region: AlbionRegion,
  path: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
) {
  const url = `https://${hosts[region]}.albiononline.com/api/gameinfo/${path}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    next: { revalidate: 90 },
  });
  if (!res.ok) throw new Error("Gameinfo HTTP " + res.status);
  return schema.parse(await res.json());
}

function parseEventsResilient(raw: unknown): KillEvent[] {
  if (!Array.isArray(raw)) return [];
  const valid: KillEvent[] = [];
  for (const item of raw) {
    const parsed = event.safeParse(item);
    if (parsed.success) valid.push(parsed.data);
  }
  return valid;
}

export async function searchPlayers(
  region: AlbionRegion,
  name: string,
): Promise<{ exact: Fighter | null; candidates: Fighter[] }> {
  const { players } = await request(
    region,
    "search?q=" + encodeURIComponent(name),
    z.object({ players: z.array(z.unknown()) }),
  );
  const valid: Fighter[] = [];
  for (const raw of players) {
    const parsed = player.safeParse(raw);
    if (parsed.success) valid.push(parsed.data);
  }
  const lowered = name.toLowerCase();
  const exact = valid.find((p) => p.Name.toLowerCase() === lowered) ?? null;
  const candidates = valid
    .filter((p) => p.Name.toLowerCase() !== lowered)
    .slice(0, 8);
  return { exact, candidates };
}

export async function findPlayer(region: AlbionRegion, name: string) {
  const { exact } = await searchPlayers(region, name);
  return exact ?? undefined;
}

export async function playerDetail(
  region: AlbionRegion,
  playerId: string,
): Promise<PlayerDetail | null> {
  const safeId = id.parse(playerId);
  return request(region, "players/" + safeId, playerDetailSchema).catch(
    () => null,
  );
}

export async function extendedHistory(region: AlbionRegion, person: Fighter) {
  const base = "players/" + id.parse(person.Id);
  const endpoints = [
    base + "/kills?limit=51&offset=0",
    base + "/deaths?limit=51&offset=0",
    base + "/topkills?range=month&limit=10",
    base + "/solokills?range=month&limit=10",
  ];
  const results = await Promise.allSettled(
    endpoints.map((ep) =>
      request(region, ep, z.unknown()).then(parseEventsResilient),
    ),
  );
  const all = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  return {
    events: uniqueEvents(
      all.filter((e) => e.Killer.Id === person.Id || e.Victim.Id === person.Id),
    ),
    missing: [
      results[0].status === "rejected" ? "킬" : "",
      results[1].status === "rejected" ? "데스" : "",
    ].filter(Boolean),
  };
}

export async function history(region: AlbionRegion, person: Fighter) {
  const base = "players/" + id.parse(person.Id);
  const [kills, deaths] = await Promise.allSettled(
    ["kills", "deaths"].map((kind) =>
      request(region, base + "/" + kind + "?limit=20&offset=0", z.unknown()).then(
        parseEventsResilient,
      ),
    ),
  );
  const all = [kills, deaths].flatMap((r) =>
    r.status === "fulfilled" ? r.value : [],
  );
  return {
    events: uniqueEvents(
      all.filter((e) => e.Killer.Id === person.Id || e.Victim.Id === person.Id),
    ),
    missing: [
      kills.status === "rejected" ? "킬" : "",
      deaths.status === "rejected" ? "데스" : "",
    ].filter(Boolean),
  };
}

export function uniqueEvents(events: KillEvent[]) {
  return [...new Map(events.map((e) => [e.EventId, e])).values()].sort(
    (a, b) => Date.parse(b.TimeStamp) - Date.parse(a.TimeStamp),
  );
}

const participant = z.object({
  id,
  name: z.string(),
  guildId: z.string().nullish(),
  guildName: z.string().nullish(),
  allianceName: z.string().nullish(),
  kills: z.number(),
  deaths: z.number(),
});
const summary = z.object({
  id: z.number(),
  startTime: z.string().datetime({ offset: true }),
  totalKills: z.number(),
  players: z.record(participant),
});
export type Roster = z.infer<typeof participant>[];

export async function battleSummary(region: AlbionRegion, battleId: number) {
  const result = await request(region, "battles/" + battleId, summary);
  if (result.id !== battleId) throw new Error("Battle ID mismatch");
  return { ...result, roster: Object.values(result.players) };
}

export const MAX_BATTLE_EVENTS = 1500;

/** Keep a battle for a week once it is over and complete; retry soon otherwise. */
export function battleCacheTtl(
  received: number,
  totalKills: number,
  startTime: string,
  now = Date.now(),
): number {
  const settled = now - Date.parse(startTime) >= 2 * 60 * 60 * 1000;
  const complete = received >= Math.min(MAX_BATTLE_EVENTS, totalKills);
  return settled && complete ? 7 * 24 * 60 * 60 * 1000 : 10 * 60 * 1000;
}

export async function battleEvents(
  region: AlbionRegion,
  battleId: number,
  totalKills?: number,
) {
  const collected = new Map<number, KillEvent>();
  const maxEvents = Math.min(
    MAX_BATTLE_EVENTS,
    totalKills ? Math.max(50, totalKills) : MAX_BATTLE_EVENTS,
  );
  const pageSize = 50;
  const batchSize = 5;
  const deadline = Date.now() + 20_000;

  // Fetch pages in small parallel batches bounded by time budget and retain successful pages on partial failures.
  for (let offset = 0; offset < maxEvents; offset += pageSize * batchSize) {
    if (Date.now() > deadline) break;

    const offsets: number[] = [];
    for (let i = 0; i < batchSize; i++) {
      const nextOffset = offset + i * pageSize;
      if (nextOffset < maxEvents) offsets.push(nextOffset);
    }

    const pages = await Promise.all(
      offsets.map((pageOffset) =>
        request(
          region,
          `events/battle/${battleId}?limit=${pageSize}&offset=${pageOffset}`,
          z.unknown(),
        )
          .then(parseEventsResilient)
          .catch(() => null),
      ),
    );

    let stop = false;
    for (const page of pages) {
      if (!page) {
        stop = true;
        break;
      }
      const before = collected.size;
      for (const item of page) {
        if (item.BattleId === battleId) collected.set(item.EventId, item);
      }
      if (
        page.length < pageSize ||
        before === collected.size ||
        (totalKills !== undefined && collected.size >= totalKills)
      ) {
        stop = true;
        break;
      }
    }
    if (stop) break;
  }

  return uniqueEvents([...collected.values()]);
}

const names: Record<string, string> = weaponNames;
export function weaponLabel(code: string) {
  const parts = /^T(\d+)_(.+?)(?:@(\d+))?$/.exec(code);
  const name = parts?.[2] ?? code;
  if (!Object.hasOwn(names, name)) return code;
  return parts
    ? parts[1] + "." + (parts[3] ?? "0") + " " + names[name]
    : names[name];
}

export function weaponStats(events: KillEvent[], playerId: string) {
  const totals = new Map<
    string,
    { weapon: string; kills: number; deaths: number }
  >();
  for (const e of uniqueEvents(events)) {
    if (e.Killer.Id !== playerId && e.Victim.Id !== playerId) continue;
    const own = [
      e.Killer,
      e.Victim,
      ...(e.Participants ?? []),
      ...(e.GroupMembers ?? []),
    ].find((p) => p.Id === playerId && p.Equipment?.MainHand?.Type);
    // Merge tiers and enchantments, keeping artifact variants separate.
    const weapon =
      own?.Equipment?.MainHand?.Type.replace(/^T[0-9]+_/, "").replace(
        /@[0-9]+$/,
        "",
      ) || "장비 미확인";
    const row = totals.get(weapon) ?? { weapon, kills: 0, deaths: 0 };
    if (e.Killer.Id === playerId) row.kills++;
    else row.deaths++;
    totals.set(weapon, row);
  }
  return [...totals.values()].sort(
    (a, b) => b.kills + b.deaths - a.kills - a.deaths,
  );
}

function role(weapon: string) {
  if (/TOOL_/.test(weapon)) return "도구";
  if (/SHAPESHIFTER/.test(weapon)) return "변신";
  if (/HOLY|NATURE/.test(weapon)) return "힐";
  if (/ARCANE|ENIGMATICORB/.test(weapon)) return "지원";
  if (/MACE|HAMMER|QUARTERSTAFF/.test(weapon)) return "탱커·제어";
  if (
    /BOW|FIRE_RINGPAIR|ICECRYSTAL|FIRESTAFF|FROSTSTAFF|CURSEDSTAFF/.test(weapon)
  )
    return "원거리";
  if (
    /GLAIVE|RAPIER|AXE|SWORD|DAGGER|SPEAR|KNUCKLES|SCYTHE|BEARPAWS|HALBERD/.test(
      weapon,
    )
  )
    return "근접";
  return "미분류";
}

export function observedTeams(events: KillEvent[], roster?: Roster) {
  const observed = new Map<string, Fighter>();
  const distinct = uniqueEvents(events);
  for (const e of distinct) {
    for (const p of [
      e.Killer,
      e.Victim,
      ...(e.Participants ?? []),
      ...(e.GroupMembers ?? []),
    ]) {
      const previous = observed.get(p.Id);
      if (
        !previous ||
        (!previous.Equipment?.MainHand?.Type && p.Equipment?.MainHand?.Type)
      )
        observed.set(p.Id, p);
    }
  }
  const members =
    roster ??
    [...observed.values()].map((p) => ({
      id: p.Id,
      name: p.Name,
      guildName: p.GuildName,
      guildId: p.GuildId,
      allianceName: null,
      kills: distinct.filter((e) => e.Killer.Id === p.Id).length,
      deaths: distinct.filter((e) => e.Victim.Id === p.Id).length,
    }));
  const grouped = new Map<string, Roster>();
  for (const p of members) {
    const key = p.guildId || p.guildName || "unguilded";
    const group = grouped.get(key) ?? [];
    group.push(p);
    grouped.set(key, group);
  }
  return [...grouped]
    .map(([key, group]) => {
      const counts = new Map<string, number>();
      const members = group
        .map((p) => {
          const weapon = observed.get(p.id)?.Equipment?.MainHand?.Type;
          const label = weapon ? role(weapon) : "장비 미확인";
          counts.set(label, (counts.get(label) ?? 0) + 1);
          return { ...p, weapon, label };
        })
        .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      return {
        key,
        name: group[0].guildName || "길드 미확인",
        alliance: group[0].allianceName,
        members,
        kills: group.reduce((n, p) => n + p.kills, 0),
        deaths: group.reduce((n, p) => n + p.deaths, 0),
        summary: [...counts].map(([label, n]) => label + " " + n).join(" · "),
      };
    })
    .sort((a, b) => b.members.length - a.members.length);
}

export function loadouts(events: KillEvent[], playerId: string) {
  return uniqueEvents(events).flatMap((e) => {
    const wearer = [
      e.Killer,
      e.Victim,
      ...(e.Participants ?? []),
      ...(e.GroupMembers ?? []),
    ].find(
      (p) =>
        p.Id === playerId &&
        p.Equipment &&
        Object.values(p.Equipment).some(Boolean),
    );
    if (!wearer?.Equipment) return [];
    return [
      {
        id: e.EventId,
        time: new Date(e.TimeStamp).toLocaleString("ko-KR", {
          timeZone: "Asia/Seoul",
          hour12: false,
        }),
        action:
          e.Killer.Id === playerId
            ? "처치"
            : e.Victim.Id === playerId
              ? "사망"
              : "참여",
        ip: wearer.AverageItemPower
          ? Math.round(wearer.AverageItemPower)
          : null,
        gear: wearer.Equipment,
      },
    ];
  });
}

export async function guildLogo(region: AlbionRegion, guildId: string) {
  const { Logo } = await request(
    region,
    "guilds/" + id.parse(guildId),
    z.object({ Logo: z.string().url().nullish() }),
  );
  if (!Logo) return null;
  const url = new URL(Logo);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !(
      url.hostname === "albiononline.com" ||
      url.hostname.endsWith(".albiononline.com")
    )
  )
    return null;
  return url.href;
}
