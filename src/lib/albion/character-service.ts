import { isDeepStrictEqual } from "node:util";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { analyzeCharacterSnapshot, type CharacterAnalysisResult } from "./analytics";
import { fetchLiveCharacterSnapshot } from "./live-adapter";
import { getAlbionDataProvider } from "./providers";
import { GAME_KNOWLEDGE_SEED_RECORDS } from "./providers/fixture-data";
import type {
  AlbionRegion,
  CharacterSearchHit,
  NormalizedCharacterSnapshot,
} from "./types";

export interface CharacterProfileBundle {
  character: {
    id: string;
    externalId: string;
    name: string;
    region: AlbionRegion;
    isFixture: boolean;
    fixtureNotice: string | null;
    guildRole: string | null;
    latestFetchedAt: string | null;
    latestFreshness: string;
    guild: {
      id: string;
      name: string;
      allianceTag: string | null;
      memberCount: number | null;
      focusSummary: string | null;
    } | null;
  };
  snapshot: NormalizedCharacterSnapshot;
  analysis: CharacterAnalysisResult;
  preferenceProfile: {
    targetContent: string | null;
    partyPreference: string | null;
    preferredWeapons: string[];
    dislikedWeapons: string[];
    desiredPlaystyle: string | null;
    comfortLevel: string | null;
    constraints: string[];
    feedbackNotes: string[];
  } | null;
  recentBuildSheets: Array<{
    id: string;
    title: string;
    version: number;
    status: string;
    confidence: number;
    patchOrDataVersion: string;
    generatedAt: string;
  }>;
}

export async function ensureGameKnowledgeSeeded(): Promise<void> {
  const count = await prisma.gameKnowledgeRecord.count();
  if (count >= GAME_KNOWLEDGE_SEED_RECORDS.length) return;

  for (const record of GAME_KNOWLEDGE_SEED_RECORDS) {
    await prisma.gameKnowledgeRecord.upsert({
      where: { id: record.id },
      update: {
        category: record.category,
        slug: record.slug,
        title: record.title,
        patchVersion: record.patchVersion,
        summary: record.summary,
        tags: record.tags,
        difficulty: record.difficulty,
        intendedContent: record.intendedContent,
        detailsJson: record.detailsJson as Prisma.InputJsonValue,
      },
      create: {
        id: record.id,
        category: record.category,
        slug: record.slug,
        title: record.title,
        patchVersion: record.patchVersion,
        summary: record.summary,
        tags: record.tags,
        difficulty: record.difficulty,
        intendedContent: record.intendedContent,
        detailsJson: record.detailsJson as Prisma.InputJsonValue,
      },
    });
  }
}

export async function searchCharacters(
  query: string,
  region?: AlbionRegion,
): Promise<CharacterSearchHit[]> {
  const provider = getAlbionDataProvider();
  return provider.searchCharacters(query, region);
}

export class ProfileUnavailable extends Error {
  constructor() {
    super("공식 서버에서 캐릭터 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
}

export function profileFailure(error: unknown) {
  if (error instanceof ProfileUnavailable) return error;
  throw error;
}

const pendingProfiles = new Map<string, Promise<CharacterProfileBundle | null>>();

export function syncAndGetCharacterProfile(
  region: AlbionRegion, nameOrId: string, options?: { allowLive?: boolean },
) {
  const key = JSON.stringify([region, nameOrId, !!options?.allowLive]);
  const pending = pendingProfiles.get(key);
  if (pending) return pending;
  const request = loadProfile(region, nameOrId, options).finally(() => pendingProfiles.delete(key));
  pendingProfiles.set(key, request);
  return request;
}

async function loadProfile(
  region: AlbionRegion,
  nameOrId: string,
  options?: { allowLive?: boolean },
): Promise<CharacterProfileBundle | null> {
  await ensureGameKnowledgeSeeded();

  const provider = getAlbionDataProvider();
  let snapshot = await provider.getCharacterSnapshot(region, nameOrId);
  if (!snapshot && options?.allowLive) {
    snapshot = await fetchLiveCharacterSnapshot(region, nameOrId).catch(() => {
      throw new ProfileUnavailable();
    });
  }
  if (!snapshot) return null;

  const analysis = analyzeCharacterSnapshot(snapshot);

  let guildRecordId: string | null = null;
  if (snapshot.guild) {
    const guildRecord = await prisma.guild.upsert({
      where: { externalId: snapshot.guild.externalId },
      update: {
        name: snapshot.guild.name,
        region: snapshot.guild.region,
        allianceTag: snapshot.guild.allianceTag,
        memberCount: snapshot.guild.memberCount,
        focusSummary: snapshot.guild.focusSummary,
      },
      create: {
        externalId: snapshot.guild.externalId,
        name: snapshot.guild.name,
        region: snapshot.guild.region,
        allianceTag: snapshot.guild.allianceTag,
        memberCount: snapshot.guild.memberCount,
        focusSummary: snapshot.guild.focusSummary,
      },
    });
    guildRecordId = guildRecord.id;
  }

  const character = await prisma.character.upsert({
    where: {
      region_externalId: {
        region: snapshot.region,
        externalId: snapshot.externalId,
      },
    },
    update: {
      name: snapshot.name,
      normalizedName: snapshot.name.toLowerCase(),
      isFixture: snapshot.isFixture,
      guildId: guildRecordId,
      guildRole: snapshot.guild?.roleInGuild ?? null,
      latestFetchedAt: new Date(snapshot.fetchedAt),
      latestFreshness: snapshot.freshnessState,
    },
    create: {
      externalId: snapshot.externalId,
      name: snapshot.name,
      normalizedName: snapshot.name.toLowerCase(),
      region: snapshot.region,
      isFixture: snapshot.isFixture,
      guildId: guildRecordId,
      guildRole: snapshot.guild?.roleInGuild ?? null,
      latestFetchedAt: new Date(snapshot.fetchedAt),
      latestFreshness: snapshot.freshnessState,
    },
    include: {
      guild: true,
      preferenceProfile: true,
    },
  });

  const record = {
    characterId: character.id,
    source: snapshot.source,
    sourceVersion: snapshot.sourceVersion,
    fetchedAt: new Date(snapshot.fetchedAt),
    region: snapshot.region,
    freshnessState: snapshot.freshnessState,
    windowDays: snapshot.windowDays,
    killFame: BigInt(snapshot.combatSummary.killFame),
    deathFame: BigInt(snapshot.combatSummary.deathFame),
    pveFame: BigInt(snapshot.combatSummary.pveFame),
    gatheringFame: BigInt(snapshot.combatSummary.gatheringFame),
    soloKills: snapshot.combatSummary.soloKills,
    smallScaleKills: snapshot.combatSummary.smallScaleKills,
    zvzKills: snapshot.combatSummary.zvzKills,
    deathsCount: snapshot.combatSummary.deathsCount,
    avgPartySize: snapshot.combatSummary.avgPartySize,
    activeDays14d: snapshot.combatSummary.activeDays14d,
    recentLoadoutsJson: snapshot.loadouts as unknown as Prisma.InputJsonValue,
    missingFields: snapshot.missingFields,
    rawPayloadJson: snapshot.rawPayload
      ? (snapshot.rawPayload as Prisma.InputJsonValue)
      : Prisma.JsonNull,
  };
  const loadouts = snapshot.loadouts;
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${character.id} FOR UPDATE`;
    const latest = await tx.characterSnapshot.findFirst({
      where: { characterId: character.id }, orderBy: { fetchedAt: "desc" },
      include: { analyses: { select: { analyzerVersion: true, summaryKo: true, evidenceRefsJson: true }, take: 1 } },
    });
    const previous = latest?.analyses[0];
    if (latest && previous?.analyzerVersion === analysis.analyzerVersion &&
        previous.summaryKo === analysis.summaryKo && isDeepStrictEqual(previous.evidenceRefsJson, analysis.evidenceRefs) &&
        Object.entries(record).every(([field, value]) => field === "fetchedAt" ||
          isDeepStrictEqual(latest[field as keyof typeof latest], value === Prisma.JsonNull ? null : value))) return;

    for (const loadout of loadouts) {
      const data = { ...loadout, lastSeenAt: loadout.lastSeenAt ? new Date(loadout.lastSeenAt) : null };
      await tx.weaponProfile.upsert({
        where: { characterId_weaponId: { characterId: character.id, weaponId: loadout.weaponId } },
        create: { characterId: character.id, ...data }, update: data,
      });
    }
    const createdSnapshot = await tx.characterSnapshot.create({ data: record });
    await tx.characterAnalysis.create({
      data: {
        characterId: character.id,
        snapshotId: createdSnapshot.id,
        analyzerVersion: analysis.analyzerVersion,
        sourceVersion: analysis.sourceVersion,
        windowDays: analysis.windowDays,
        confidence: analysis.confidence,
        primaryContentMode: analysis.primaryContentMode,
        likelyContentModesJson:
          analysis.likelyContentModes as unknown as Prisma.InputJsonValue,
        preferredWeaponsJson:
          analysis.preferredWeapons as unknown as Prisma.InputJsonValue,
        equipmentPatternsJson:
          analysis.equipmentPatterns as unknown as Prisma.InputJsonValue,
        activitySignalsJson:
          analysis.activitySignals as unknown as Prisma.InputJsonValue,
        missingDataWarnings: analysis.missingDataWarnings,
        evidenceRefsJson:
          analysis.evidenceRefs as unknown as Prisma.InputJsonValue,
        summaryKo: analysis.summaryKo,
      },
    });
  });

  const recentBuildSheets = await prisma.buildSheet.findMany({
    where: { characterId: character.id },
    orderBy: [{ version: "desc" }, { generatedAt: "desc" }],
    take: 10,
    select: {
      id: true,
      title: true,
      version: true,
      status: true,
      confidence: true,
      patchOrDataVersion: true,
      generatedAt: true,
    },
  });

  return {
    character: {
      id: character.id,
      externalId: character.externalId,
      name: character.name,
      region: character.region as AlbionRegion,
      isFixture: character.isFixture,
      fixtureNotice: snapshot.fixtureNotice,
      guildRole: character.guildRole,
      latestFetchedAt: character.latestFetchedAt?.toISOString() ?? null,
      latestFreshness: character.latestFreshness,
      guild: character.guild
        ? {
            id: character.guild.id,
            name: character.guild.name,
            allianceTag: character.guild.allianceTag,
            memberCount: character.guild.memberCount,
            focusSummary: character.guild.focusSummary,
          }
        : null,
    },
    snapshot,
    analysis,
    preferenceProfile: character.preferenceProfile
      ? {
          targetContent: character.preferenceProfile.targetContent,
          partyPreference: character.preferenceProfile.partyPreference,
          preferredWeapons: character.preferenceProfile.preferredWeapons,
          dislikedWeapons: character.preferenceProfile.dislikedWeapons,
          desiredPlaystyle: character.preferenceProfile.desiredPlaystyle,
          comfortLevel: character.preferenceProfile.comfortLevel,
          constraints: character.preferenceProfile.constraints,
          feedbackNotes: character.preferenceProfile.feedbackNotes,
        }
      : null,
    recentBuildSheets: recentBuildSheets.map((s) => ({
      ...s,
      generatedAt: s.generatedAt.toISOString(),
    })),
  };
}
