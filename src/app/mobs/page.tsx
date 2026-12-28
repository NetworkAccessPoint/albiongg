import type { Metadata } from "next";
import { MobsExplorer } from "@/components/mobs-explorer";

export const metadata: Metadata = {
  title: "몬스터 도감 · 명성 & 전리품 DB · AlbionGG",
  description:
    "알비온 온라인 팩션·콘텐츠·티어별 몬스터 체력·공격력·명성 스케일링 및 전리품 드롭 테이블 데이터베이스",
};

export default function MobsPage() {
  return <MobsExplorer />;
}
