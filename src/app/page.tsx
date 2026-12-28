import { CharacterSearchPanel } from "@/components/character-search-panel";
import { HomeLiveDashboard } from "@/components/home-live-dashboard";
import { searchCharacters } from "@/lib/albion/character-service";
import { getRecentTopBattles } from "@/lib/albion/live-battles";
import { getLiveMetaBuilds } from "@/lib/albion/meta-builds";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [fixtures, battles, meta] = await Promise.all([
    searchCharacters(""),
    getRecentTopBattles("asia", 8).catch(() => []),
    getLiveMetaBuilds("asia", "all", "weapon", "all").catch(() => null),
  ]);

  return (
    <>
      <CharacterSearchPanel initialFixtures={fixtures} />
      <HomeLiveDashboard battles={battles} topMeta={meta?.items ?? []} />
    </>
  );
}
