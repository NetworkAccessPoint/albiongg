import type { Metadata } from "next";
import { WorldMapExplorer } from "@/components/world-map-explorer";

export const metadata: Metadata = {
  title: "월드맵 · 내 위치 기반 컨텐츠 추천 · AlbionGG",
  description:
    "알비온 온라인 로얄 대륙·아웃랜드 전체 구역 인터랙티브 월드맵 및 현재 위치·원하는 컨텐츠 기반 최적 구역 추천기",
};

export default async function WorldPage({searchParams}:{searchParams:Promise<{zone?:string}>}) {
  const value=(await searchParams).zone;
  const initial=typeof value==="string"?value.slice(0,100):"";
  return <WorldMapExplorer key={initial} initial={initial} />;
}
