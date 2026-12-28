import type { Metadata } from "next";
import { MarketExplorer } from "@/components/market-explorer";
import { getGoldHistory } from "@/lib/albion/market";
import type { AlbionRegion } from "@/lib/albion/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "경제 · 제작 · 인챈트 · 섬 계산기 · 골드 · AlbionGG",
  description:
    "알비온 온라인 제련·제련 체인·제작·인챈트 업그레이드 손익 계산기, 개인 섬(농사·노동자) 플래너, 블랙존 은신처 RRR·도시 보너스 치트시트, 골드 시세 추이 및 포트폴리오",
};

const VALID_REGIONS = new Set<AlbionRegion>(["asia", "europe", "americas"]);

export default async function MarketPage({
  searchParams,
}: {
  searchParams: Promise<{ region?: string }>;
}) {
  const sp = await searchParams;
  const region: AlbionRegion =
    sp.region && VALID_REGIONS.has(sp.region as AlbionRegion)
      ? (sp.region as AlbionRegion)
      : "asia";

  const gold = await getGoldHistory(region, 168).catch(() => []);

  return <MarketExplorer initialRegion={region} initialGold={gold} />;
}
