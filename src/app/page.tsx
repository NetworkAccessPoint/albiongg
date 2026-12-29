import { TodayBonuses } from "@/components/today-bonuses";
import { Suspense } from "react";
import { CharacterSearchPanel } from "@/components/character-search-panel";
import { HomeLiveDashboard } from "@/components/home-live-dashboard";
import { searchCharacters } from "@/lib/albion/character-service";
import { getRecentTopBattles } from "@/lib/albion/live-battles";
import { getLiveMetaBuilds } from "@/lib/albion/meta-builds";

export const dynamic = "force-dynamic";

async function LiveDashboard() {
  const [battles, meta] = await Promise.all([
    getRecentTopBattles("asia", 8, { sort: "recent", minPlayers: 50 }).catch(() => null),
    getLiveMetaBuilds("asia", "all", "weapon", "all").catch(() => null),
  ]);

  return <HomeLiveDashboard battles={battles} topMeta={meta?.items ?? []} />;
}

export default async function LandingPage({ searchParams }: {
  searchParams: Promise<{ region?: string }>;
}) {
  const { region } = await searchParams;
  const fixtures = await searchCharacters("");
  return (
    <>
      <CharacterSearchPanel initialFixtures={fixtures} />
      <TodayBonuses key={region} initialRegion={region === "europe" || region === "americas" ? region : "asia"} />
      <Suspense
        fallback={
          <p role="status" className="mt-8 text-sm text-slate-400">
            실시간 메타와 전투 기록을 불러오는 중…
          </p>
        }
      >
        <LiveDashboard />
      </Suspense>
    </>
  );
}
