import type {
  AlbionRegion,
  CharacterSearchHit,
  NormalizedCharacterSnapshot,
} from "../types";

export interface AlbionDataProvider {
  readonly providerName: string;
  readonly sourceVersion: string;
  searchCharacters(
    query: string,
    region?: AlbionRegion,
  ): Promise<CharacterSearchHit[]>;
  getCharacterSnapshot(
    region: AlbionRegion,
    characterNameOrId: string,
  ): Promise<NormalizedCharacterSnapshot | null>;
  listAvailableFixtures?(): Promise<CharacterSearchHit[]>;
}
