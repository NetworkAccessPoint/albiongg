import type { Metadata } from "next";
import {
  BuildBuilder,
  type BuildBuilderInitial,
  type EquippedSlotState,
} from "@/components/build-builder";
import type { AlbionRegion } from "@/lib/albion/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "비주얼 빌드 빌더 · 세팅 공유 · AlbionGG",
  description:
    "알비온 온라인 아이콘 검색·드래그 앤 드롭 빌드 빌더, 부위별 티어/인챈트 믹스 및 실시간 예상 실버 계산",
};

const VALID_REGIONS = new Set<AlbionRegion>(["asia", "europe", "americas"]);

function parseSlotParam(
  raw: string | undefined,
  fallbackCode: string,
  defaultTier: number,
  defaultEnchant: number,
  fixedTier = false,
): EquippedSlotState {
  if (!raw || !raw.trim()) {
    return { code: fallbackCode, tier: defaultTier, enchant: defaultEnchant };
  }
  const trimmed = raw.trim();
  if (fixedTier) {
    return { code: trimmed, tier: defaultTier, enchant: 0 };
  }
  const m = /^T(\d+)_(.+?)(?:@(\d+))?$/.exec(trimmed);
  if (m) {
    const t = Number(m[1]);
    const e = m[3] ? Number(m[3]) : 0;
    return {
      code: m[2],
      tier: [4, 5, 6, 7, 8].includes(t) ? t : defaultTier,
      enchant: [0, 1, 2, 3, 4].includes(e) ? e : defaultEnchant,
    };
  }
  return { code: trimmed, tier: defaultTier, enchant: defaultEnchant };
}

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) =>
    typeof sp[k] === "string" && sp[k].trim() ? sp[k].trim() : undefined;

  const regionRaw = pick("region") ?? "asia";
  const region: AlbionRegion = VALID_REGIONS.has(regionRaw as AlbionRegion)
    ? (regionRaw as AlbionRegion)
    : "asia";

  const tierNum = Number(pick("tier") ?? "6");
  const enchantNum = Number(pick("enchant") ?? "1");
  const defaultTier = [4, 5, 6, 7, 8].includes(tierNum) ? tierNum : 6;
  const defaultEnchant = [0, 1, 2, 3, 4].includes(enchantNum) ? enchantNum : 1;

  const initial: BuildBuilderInitial = {
    region,
    title: pick("title") ?? "배틀액스 만능 세팅",
    note: pick("note") ?? "",
    slots: {
      w: parseSlotParam(pick("w"), "MAIN_AXE", defaultTier, defaultEnchant),
      o: parseSlotParam(pick("o"), "OFF_TORCH", defaultTier, defaultEnchant),
      h: parseSlotParam(
        pick("h"),
        "HEAD_LEATHER_SET2",
        defaultTier,
        defaultEnchant,
      ),
      a: parseSlotParam(
        pick("a"),
        "ARMOR_LEATHER_SET1",
        defaultTier,
        defaultEnchant,
      ),
      s: parseSlotParam(
        pick("s"),
        "SHOES_PLATE_SET1",
        defaultTier,
        defaultEnchant,
      ),
      c: parseSlotParam(
        pick("c"),
        "CAPEITEM_FW_THETFORD",
        defaultTier,
        defaultEnchant,
      ),
      f: parseSlotParam(pick("f"), "T8_MEAL_STEW", 8, 0, true),
      p: parseSlotParam(pick("p"), "T6_POTION_HEAL", 6, 0, true),
    },
  };

  return <BuildBuilder initial={initial} />;
}
