import type { Metadata } from "next";
import {
  BuildBuilder,
  type BuildBuilderInitial,
} from "@/components/build-builder";
import type { AlbionRegion } from "@/lib/albion/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "빌드 빌더 · 세팅 공유 · AlbionGG",
  description:
    "알비온 온라인 커스텀 빌드 조합, 실시간 예상 실버 자동 계산 및 링크 공유",
};

const VALID_REGIONS = new Set<AlbionRegion>(["asia", "europe", "americas"]);

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string, fallback: string) =>
    typeof sp[k] === "string" && sp[k].trim() ? sp[k].trim() : fallback;

  const regionRaw = pick("region", "asia");
  const region: AlbionRegion = VALID_REGIONS.has(regionRaw as AlbionRegion)
    ? (regionRaw as AlbionRegion)
    : "asia";

  const tierNum = Number(pick("tier", "6"));
  const enchantNum = Number(pick("enchant", "1"));

  const initial: BuildBuilderInitial = {
    region,
    title: pick("title", "배틀액스 만능 세팅"),
    note: pick("note", ""),
    tier: [4, 5, 6, 7, 8].includes(tierNum) ? tierNum : 6,
    enchant: [0, 1, 2, 3, 4].includes(enchantNum) ? enchantNum : 1,
    slots: {
      w: pick("w", "MAIN_AXE"),
      o: pick("o", "OFF_TORCH"),
      h: pick("h", "HEAD_LEATHER_SET2"),
      a: pick("a", "ARMOR_LEATHER_SET1"),
      s: pick("s", "SHOES_PLATE_SET1"),
      c: pick("c", "CAPEITEM_FW_THETFORD"),
      f: pick("f", "T8_MEAL_STEW"),
      p: pick("p", "T6_POTION_HEAL"),
    },
  };

  return <BuildBuilder initial={initial} />;
}
