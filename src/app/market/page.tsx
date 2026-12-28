import type { Metadata } from "next";
import { MarketExplorer } from "@/components/market-explorer";
import { getGoldHistory, getItemMarketSnapshot } from "@/lib/albion/market";
import type { AlbionRegion } from "@/lib/albion/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "실시간 시세 · 골드 · 제작 계산기 · AlbionGG",
  description:
    "알비온 온라인 도시별 실시간 시세 비교, 암시장 차익, 골드 시세 추이, 제련·제작 반환율(RRR) 수익 계산기",
};

const VALID_REGIONS = new Set<AlbionRegion>(["asia", "europe", "americas"]);

export default async function MarketPage({
  searchParams,
}: {
  searchParams: Promise<{ region?: string; item?: string }>;
}) {
  const sp = await searchParams;
  const region: AlbionRegion =
    sp.region && VALID_REGIONS.has(sp.region as AlbionRegion)
      ? (sp.region as AlbionRegion)
      : "asia";
  const item =
    sp.item && /^[A-Z0-9_@]+$/i.test(sp.item) ? sp.item : "T6_MAIN_AXE";

  const [snapshot, gold] = await Promise.all([
    getItemMarketSnapshot(region, item).catch(() => null),
    getGoldHistory(region, 168).catch(() => []),
  ]);

  return (
    <MarketExplorer
      initialRegion={region}
      initialItem={item}
      initialSnapshot={snapshot}
      initialGold={gold}
    />
  );
}
