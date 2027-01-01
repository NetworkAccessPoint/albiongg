import { unstable_cache } from "next/cache";
import Link from "next/link";
import { latestNews } from "@/lib/albion/news-board";
import { updates } from "@/lib/albion/updates";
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

export const metadata = { alternates: { canonical: "/" } };

async function LatestHeadline() {
  const latest = await latestNews().catch(() => null);
  const headline = latest ?? updates[0];
  return (
      <Link href={latest?.href ?? "/updates"} className="panel-surface mt-4 flex flex-wrap items-center gap-3 p-4 text-sm hover:border-amberforge-400">
        <strong className="text-amberforge-300">패치·공략 센터</strong>
        <span className="text-slate-400">{headline.date}</span><span>{headline.title} →</span>
      </Link>
  );
}

// Keep only the three public cards per server, never an individual search.
const homeMeta = unstable_cache(async (region: ServerKey) => {
  const data = await getLiveMetaBuilds(region, "all", "weapon", "all");
  return data.items.slice(0, 3);
}, ["home-meta-v1"], { revalidate: 60 });

async function LiveDashboard({region}:{region:ServerKey}) {
  const [battles, meta] = await Promise.all([
    getRecentTopBattles(region, 8, { sort: "recent", minPlayers: 50 }).catch(() => null),
    homeMeta(region).catch(() => []),
  ]);

  return <HomeLiveDashboard region={region} battles={battles} topMeta={meta} />;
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
      <TodayBonuses initialRegion={region} />
      <Suspense fallback={<Link href="/updates" className="mt-4 block p-4 text-sm">패치·공략 센터 →</Link>}>
        <LatestHeadline />
      </Suspense>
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
