export type AlbionRegion = "americas" | "europe" | "asia";

export type FreshnessState = "fresh" | "stale" | "partial" | "unknown";

export interface NormalizedGuildInfo {
  externalId: string;
  name: string;
  region: AlbionRegion;
  allianceTag: string | null;
  memberCount: number | null;
  focusSummary: string | null;
  roleInGuild: string | null;
}

export interface NormalizedLoadoutUsage {
  weaponId: string;
  weaponName: string;
  weaponLine: string;
  usageCount: number;
  usageShare: number;
  killCount: number;
  deathCount: number;
  avgItemPower: number | null;
  primaryOffhand: string | null;
  primaryHead: string | null;
  primaryChest: string | null;
  primaryShoes: string | null;
  lastSeenAt: string | null;
}

type Outcomes = { kills: number; deaths: number };
export interface NormalizedCharacterSnapshot {
  trend?: {
    daily: Outcomes[];
    week: Outcomes;
    month: Outcomes;
    weapons: Array<{ name: string; week: Outcomes; month: Outcomes }>;
  };
  externalId: string;
  name: string;
  region: AlbionRegion;
  isFixture: boolean;
  fixtureNotice: string | null;
  source: string;
  sourceVersion: string;
  fetchedAt: string;
  freshnessState: FreshnessState;
  windowDays: number;
  guild: NormalizedGuildInfo | null;
  combatSummary: {
    killFame: number;
    deathFame: number;
    pveFame: number;
    gatheringFame: number;
    soloKills: number;
    smallScaleKills: number;
    zvzKills: number;
    deathsCount: number;
    avgPartySize: number | null;
    activeDays14d: number;
  };
  loadouts: NormalizedLoadoutUsage[];
  missingFields: string[];
  rawPayload?: Record<string, unknown>;
}

export interface CharacterSearchHit {
  externalId: string;
  name: string;
  region: AlbionRegion;
  guildName: string | null;
  allianceTag: string | null;
  primaryWeapon: string | null;
  freshnessState: FreshnessState;
  source: string;
  sourceVersion: string;
  isFixture: boolean;
}
