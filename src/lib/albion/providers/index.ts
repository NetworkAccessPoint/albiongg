import { getServerEnv } from "@/lib/env";
import { FixtureAlbionDataProvider } from "./fixture-provider";
import type { AlbionDataProvider } from "./types";

let cachedProvider: AlbionDataProvider | null = null;

export function getAlbionDataProvider(): AlbionDataProvider {
  if (cachedProvider) return cachedProvider;
  const env = getServerEnv();
  switch (env.ALBION_DATA_PROVIDER) {
    case "fixture":
    default:
      cachedProvider = new FixtureAlbionDataProvider();
      return cachedProvider;
  }
}

export type { AlbionDataProvider } from "./types";
export { FixtureAlbionDataProvider } from "./fixture-provider";
