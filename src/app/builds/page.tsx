import type { Metadata } from "next";
import { BuildsExplorer } from "@/components/builds-explorer";

export const metadata: Metadata = {
  title: "콘텐츠별 추천 빌드 · AlbionGG",
  description:
    "스태틱 던전, 미스트, 오염된 던전, 아발론 로드, 소규모 로밍, ZvZ 등 알비온 온라인 콘텐츠별 추천 빌드 모음",
};

export default function BuildsPage() {
  return <BuildsExplorer />;
}
