import { balanceUpdates } from "@/lib/albion/updates";
import type { Metadata } from "next";
import { BuildsExplorer } from "@/components/builds-explorer";
import { getLiveMetaBuilds } from "@/lib/albion/meta-builds";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "빌드 추천 · 실시간 메타 통계 · AlbionGG",
  description:
    "알비온 공식 킬보드 기반 공개 전적 킬 비율·관측 비중·평균 IP 메타 빌드 통계와 스태틱 던전·미스트·ZvZ 콘텐츠별 가이드 빌드",
};

export default async function BuildsPage({searchParams}:{searchParams:Promise<{region?:string;line?:string}>}) {
  const {region,line}=await searchParams;
  const guideLine = line && balanceUpdates(line).length ? line : "";
  const initialMeta = guideLine ? null : await getLiveMetaBuilds(region==="europe" || region==="americas" ? region : "asia", "all", "weapon").catch(
    () => null,
  );
  return <BuildsExplorer key={guideLine} guideLine={guideLine} initialMeta={initialMeta} />;
}
