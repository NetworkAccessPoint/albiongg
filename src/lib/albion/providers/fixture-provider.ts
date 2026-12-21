import type {
  AlbionRegion,
  CharacterSearchHit,
  NormalizedCharacterSnapshot,
} from "../types";
import {
  FICTIONAL_CHARACTER_FIXTURES,
  FIXTURE_SOURCE_NAME,
  FIXTURE_SOURCE_VERSION,
} from "./fixture-data";
import type { AlbionDataProvider } from "./types";

function toSearchHit(
  snapshot: NormalizedCharacterSnapshot,
): CharacterSearchHit {
  const primary = [...snapshot.loadouts].sort(
    (a, b) => b.usageShare - a.usageShare,
  )[0];

  return {
    externalId: snapshot.externalId,
    name: snapshot.name,
    region: snapshot.region,
    guildName: snapshot.guild?.name ?? null,
    allianceTag: snapshot.guild?.allianceTag ?? null,
    primaryWeapon: primary?.weaponName ?? null,
    freshnessState: snapshot.freshnessState,
    source: snapshot.source,
    sourceVersion: snapshot.sourceVersion,
    isFixture: snapshot.isFixture,
  };
}

export class FixtureAlbionDataProvider implements AlbionDataProvider {
  readonly providerName = FIXTURE_SOURCE_NAME;
  readonly sourceVersion = FIXTURE_SOURCE_VERSION;

  async searchCharacters(
    query: string,
    region?: AlbionRegion,
  ): Promise<CharacterSearchHit[]> {
    const normalized = query.trim().toLowerCase();
    return FICTIONAL_CHARACTER_FIXTURES.filter((item) => {
      if (region && item.region !== region) return false;
      if (!normalized) return true;
      return (
        item.name.toLowerCase().includes(normalized) ||
        (item.guild?.name.toLowerCase().includes(normalized) ?? false)
      );
    }).map(toSearchHit);
  }

  async getCharacterSnapshot(
    region: AlbionRegion,
    characterNameOrId: string,
  ): Promise<NormalizedCharacterSnapshot | null> {
    const normalized = characterNameOrId.trim().toLowerCase();
    const match = FICTIONAL_CHARACTER_FIXTURES.find(
      (item) =>
        item.region === region &&
        (item.name.toLowerCase() === normalized ||
          item.externalId.toLowerCase() === normalized),
    );
    if (!match) return null;
    return structuredClone(match);
  }

  async listAvailableFixtures(): Promise<CharacterSearchHit[]> {
    return FICTIONAL_CHARACTER_FIXTURES.map(toSearchHit);
  }
}
