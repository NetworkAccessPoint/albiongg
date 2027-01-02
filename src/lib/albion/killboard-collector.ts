import { z } from "zod";
import { prisma } from "@/lib/db";
import type { AlbionRegion } from "./types";

const HOSTS: Record<AlbionRegion, string> = {
  asia: "gameinfo-sgp",
  europe: "gameinfo-ams",
  americas: "gameinfo",
};

const MAX_PG_INT = 2_147_483_647;
const COLLECT_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes per region
const RETENTION_DAYS = 14;

const itemSchema = z
  .object({
    Type: z.string(),
    Quality: z.number().nullish(),
  })
  .nullish();

const equipmentSchema = z
  .object({
    MainHand: itemSchema,
    OffHand: itemSchema,
    Head: itemSchema,
    Armor: itemSchema,
    Shoes: itemSchema,
    Cape: itemSchema,
  })
  .nullish();

const fighterSchema = z.object({
  Id: z.string(),
  Name: z.string(),
  AverageItemPower: z.number().nullish(),
  Equipment: equipmentSchema,
});

const rawEventSchema = z.object({
  EventId: z.number().int().positive(),
  TimeStamp: z.string(),
  TotalVictimKillFame: z.number().nullish(),
  numberOfParticipants: z.number().int().nullish(),
  groupMemberCount: z.number().int().nullish(),
  Participants: z.array(z.unknown()).nullish(),
  GroupMembers: z.array(z.unknown()).nullish(),
  Killer: fighterSchema,
  Victim: fighterSchema,
});

type RawEvent = z.infer<typeof rawEventSchema>;

function stripTierEnchant(code: string | null | undefined): string | null {
  if (!code) return null;
  const base = code.split("@")[0].replace(/^T\d+_/, "");
  return base || null;
}

function toIconCode(rawCode: string | null | undefined): string | null {
  if (!rawCode) return null;
  const cleaned = rawCode.split("@")[0];
  if (!/^[a-zA-Z0-9_-]+$/.test(cleaned)) return null;
  return cleaned;
}

function clampInt(n: number | null | undefined): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return 0;
  return Math.min(MAX_PG_INT, Math.max(0, Math.round(n)));
}

function classifyScale(participants: number): "solo" | "small_scale" | "zvz" {
  if (participants <= 1) return "solo";
  if (participants <= 7) return "small_scale";
  return "zvz";
}

async function fetchEventsPage(
  region: AlbionRegion,
  offset: number,
): Promise<RawEvent[]> {
  const url = `https://${HOSTS[region]}.albiononline.com/api/gameinfo/events?limit=51&offset=${offset}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Gameinfo events HTTP ${res.status}`);
  const raw = (await res.json()) as unknown;
  if (!Array.isArray(raw)) return [];
  const parsed: RawEvent[] = [];
  for (const item of raw) {
    const ok = rawEventSchema.safeParse(item);
    if (ok.success) parsed.push(ok.data);
  }
  return parsed;
}

const lastCollectedAt = new Map<AlbionRegion, number>();
const inFlight = new Map<AlbionRegion, Promise<number>>();

export async function collectKillboardEvents(
  region: AlbionRegion,
  force = false,
): Promise<number> {
  const now = Date.now();
  const prev = lastCollectedAt.get(region) ?? 0;
  if (!force && now - prev < COLLECT_INTERVAL_MS) {
    return 0;
  }

  const running = inFlight.get(region);
  if (running) return running;

  const task = (async () => {
    try {
      // The homepage probe also refreshes meta data. Share the battle cooldown
      // instead of issuing six concurrent requests while the API recovers.
      const pause = await prisma.apiCache.findUnique({where:{key:"battle-history-pause"}});
      const limited = pause && +pause.expiresAt > now;
      if (limited && Number((pause.payload as {until?:number})?.until) > now) return 0;
      const offsets = limited ? [0] : [0, 51, 102, 153, 204, 255];
      const pages = await Promise.allSettled(
        offsets.map((offset) => fetchEventsPage(region, offset)),
      );

      const byId = new Map<number, RawEvent>();
      for (const page of pages) {
        if (page.status !== "fulfilled") continue;
        for (const ev of page.value) {
          byId.set(ev.EventId, ev);
        }
      }

      const rows = [...byId.values()].map((ev) => {
        const participants = Math.max(
          ev.numberOfParticipants ?? 0,
          ev.Participants?.length ?? 0,
          ev.groupMemberCount ?? 0,
          ev.GroupMembers?.length ?? 0,
          1,
        );
        const kEq = ev.Killer.Equipment;
        const vEq = ev.Victim.Equipment;
        const ts = new Date(ev.TimeStamp);
        return {
          region,
          eventId: ev.EventId,
          timestamp: Number.isNaN(ts.getTime()) ? new Date() : ts,
          scale: classifyScale(participants),
          participants,
          totalKillFame: clampInt(ev.TotalVictimKillFame),
          killerName: ev.Killer.Name,
          killerWeapon: stripTierEnchant(kEq?.MainHand?.Type),
          killerOffhand: stripTierEnchant(kEq?.OffHand?.Type),
          killerHead: stripTierEnchant(kEq?.Head?.Type),
          killerArmor: stripTierEnchant(kEq?.Armor?.Type),
          killerShoes: stripTierEnchant(kEq?.Shoes?.Type),
          killerCape: stripTierEnchant(kEq?.Cape?.Type),
          killerIcon: toIconCode(kEq?.MainHand?.Type),
          killerIp:
            ev.Killer.AverageItemPower && ev.Killer.AverageItemPower > 300
              ? Math.round(ev.Killer.AverageItemPower)
              : null,
          victimWeapon: stripTierEnchant(vEq?.MainHand?.Type),
          victimOffhand: stripTierEnchant(vEq?.OffHand?.Type),
          victimHead: stripTierEnchant(vEq?.Head?.Type),
          victimArmor: stripTierEnchant(vEq?.Armor?.Type),
          victimShoes: stripTierEnchant(vEq?.Shoes?.Type),
          victimCape: stripTierEnchant(vEq?.Cape?.Type),
          victimIcon: toIconCode(vEq?.MainHand?.Type),
          victimIp:
            ev.Victim.AverageItemPower && ev.Victim.AverageItemPower > 300
              ? Math.round(ev.Victim.AverageItemPower)
              : null,
        };
      });

      if (rows.length > 0) {
        const result = await prisma.killboardEvent.createMany({
          data: rows,
          skipDuplicates: true,
        });
        lastCollectedAt.set(region, Date.now());

        // Prune events older than 14 days
        const cutoff = new Date(
          Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000,
        );
        await prisma.killboardEvent
          .deleteMany({ where: { region, timestamp: { lt: cutoff } } })
          .catch(() => {});

        return result.count;
      }
      lastCollectedAt.set(region, Date.now());
      return 0;
    } catch {
      return 0;
    } finally {
      inFlight.delete(region);
    }
  })();

  inFlight.set(region, task);
  return task;
}

export function getLastCollectedAt(region: AlbionRegion): number {
  return lastCollectedAt.get(region) ?? 0;
}
