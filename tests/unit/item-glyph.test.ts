import { describe, expect, it } from "vitest";
import {
  resolveItemGlyph,
  type ItemGlyph,
  type ItemSlot,
} from "@/lib/albion/item-glyph";

const UNKNOWN_ITEMS: Array<[ItemSlot, string, ItemGlyph]> = [
  ["weapon", "Mystery Relic", "sword"],
  ["offhand", "Mystery Relic", "shield"],
  ["head", "Mystery Relic", "hood"],
  ["chest", "Mystery Relic", "jacket"],
  ["shoes", "Mystery Relic", "boots"],
  ["cape", "Mystery Relic", "cape"],
  ["food", "Mystery Relic", "meat"],
  ["potion", "Mystery Relic", "potion"],
];

describe("resolveItemGlyph", () => {
  it("matches fixture item names in Korean and English", () => {
    expect(resolveItemGlyph("weapon", "전투도끼 (1H Battleaxe)")).toBe("axe");
    expect(resolveItemGlyph("weapon", "곰발바닥 (Bear Paws)")).toBe("paw");
    expect(resolveItemGlyph("weapon", "쌍검 (Dual Swords)")).toBe("swords");
    expect(resolveItemGlyph("offhand", "횃불 (Torch)")).toBe("torch");
    expect(resolveItemGlyph("head", "사냥꾼 두건 (Hunter Hood)")).toBe("hood");
    expect(resolveItemGlyph("chest", "용병 재킷 (Mercenary Jacket)")).toBe(
      "jacket",
    );
    expect(resolveItemGlyph("shoes", "왕실 샌들 (Royal Sandals)")).toBe(
      "sandals",
    );
    expect(resolveItemGlyph("shoes", "병사 장화 (Soldier Boots)")).toBe("boots");
    expect(resolveItemGlyph("food", "쇠고기 스튜 (Beef Stew)")).toBe("stew");
    expect(resolveItemGlyph("food", "구운 돼지고기 (Roast Pork)")).toBe("meat");
  });

  it("prefers the more specific weapon keyword", () => {
    expect(resolveItemGlyph("weapon", "Heavy Crossbow")).toBe("crossbow");
    expect(resolveItemGlyph("weapon", "Longbow")).toBe("bow");
    expect(resolveItemGlyph("weapon", "Broadsword")).toBe("sword");
  });

  it("falls back to the slot's icon for unknown names", () => {
    for (const [slot, name, glyph] of UNKNOWN_ITEMS) {
      expect(resolveItemGlyph(slot, name)).toBe(glyph);
    }
  });

  it("shows an empty slot for missing or two-handed offhands", () => {
    expect(resolveItemGlyph("offhand", null)).toBe("empty");
    expect(resolveItemGlyph("offhand", "없음 (양손 무기)")).toBe("empty");
    expect(resolveItemGlyph("weapon", "  ")).toBe("empty");
  });
});
