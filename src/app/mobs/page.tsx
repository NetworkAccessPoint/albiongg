import type { Metadata } from "next";
import { MobsExplorer } from "@/components/mobs-explorer";

export const metadata: Metadata = {
  title: "몬스터 도감 · 예상 명성과 전리품 · AlbionGG",
  description:
    "알비온 온라인 팩션·콘텐츠·티어별 몬스터 예상 체력·공격력·명성과 전리품 안내",
};

export default async function MobsPage({searchParams}:{searchParams:Promise<{q?:string}>}) {
  const value=(await searchParams).q;
  const initial=typeof value==="string"?value.slice(0,100):"";
  return <MobsExplorer key={initial} initial={initial} />;
}
