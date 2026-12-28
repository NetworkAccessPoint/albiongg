import type { Metadata } from "next";
import { AvalonMapExplorer } from "@/components/avalon-map-explorer";

export const metadata: Metadata = {
  title: "아발론의 길 지도 · 포탈 경로 플래너 · AlbionGG",
  description:
    "알비온 온라인 아발론의 길 전체 400개 구역 지도, 티어·은신처(HO)·황금 상자·채집 스팟 필터링, 포탈 타이머 및 디스코드 경로 생성기",
};

export default function AvalonPage() {
  return <AvalonMapExplorer />;
}
