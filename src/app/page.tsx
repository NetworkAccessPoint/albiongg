import { cookies } from "next/headers";
import type { ServerKey } from "@/lib/albion/bonus-servers";
import { TodayBonuses } from "@/components/today-bonuses";
import { Suspense } from "react";
import { CharacterSearchPanel } from "@/components/character-search-panel";
import { HomeLiveDashboard } from "@/components/home-live-dashboard";
import { searchCharacters } from "@/lib/albion/character-service";
import { getRecentTopBattles } from "@/lib/albion/live-battles";
import { getLiveMetaBuilds } from "@/lib/albion/meta-builds";

export const dynamic = "force-dynamic";

async function LiveDashboard({region}:{region:ServerKey}) {
  const [battles, meta] = await Promise.all([
    getRecentTopBattles(region, 8, { sort: "recent", minPlayers: 50 }).catch(() => null),
    getLiveMetaBuilds(region, "all", "weapon", "all").catch(() => null),
  ]);

  return <HomeLiveDashboard region={region} battles={battles} topMeta={meta?.items ?? []} />;
}

export default async function LandingPage({ searchParams }: {
  searchParams: Promise<{ region?: string }>;
}) {
  const selected = (await searchParams).region ?? (await cookies()).get("agg-region")?.value;
  const region = selected === "europe" || selected === "americas" ? selected : "asia";
  const fixtures = await searchCharacters("");
  return (
    <>
      <CharacterSearchPanel region={region} initialFixtures={fixtures} />
      <TodayBonuses key={region} initialRegion={region === "europe" || region === "americas" ? region : "asia"} />
      <Suspense key={region}
        fallback={
          <p role="status" className="mt-8 text-sm text-slate-400">
            실시간 메타와 전투 기록을 불러오는 중…
          </p>
        }
      >
        <LiveDashboard region={region} />
      </Suspense>
    </>
  );
}
