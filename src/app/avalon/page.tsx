import type { Metadata } from "next";
import { AvalonMapExplorer } from "@/components/avalon-map-explorer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "아발론의 길 지도 · 실시간 길드 포탈 맵 · AlbionGG",
  description:
    "알비온 온라인 아발론의 길 전체 400개 구역 도감, 실시간 길드 공유 포탈 그래프, 최단 탈출 경로(Way Out), 디스코드 웹훅 전송 및 타이머",
};

export default async function AvalonPage({
  searchParams,
}: {
  searchParams: Promise<{ map?: string }>;
}) {
  const sp = await searchParams;
  const initialMapId =
    sp.map && /^[a-f0-9]{8,16}$/.test(sp.map) ? sp.map : null;

  return <AvalonMapExplorer initialMapId={initialMapId} />;
}
