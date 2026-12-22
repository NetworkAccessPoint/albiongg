/**
 * Maps an equipment slot and a free-text item name to one of our own item
 * glyphs. Item names come from fixtures and from AI output, so matching is by
 * keyword (Korean and English) with a per-slot fallback; an unknown item still
 * gets the right kind of icon for its slot.
 */
export type ItemSlot =
  | "weapon"
  | "offhand"
  | "head"
  | "chest"
  | "shoes"
  | "cape"
  | "food"
  | "potion";

export type ItemGlyph =
  | "axe"
  | "paw"
  | "sword"
  | "swords"
  | "dagger"
  | "spear"
  | "bow"
  | "crossbow"
  | "hammer"
  | "mace"
  | "staff"
  | "torch"
  | "shield"
  | "book"
  | "hood"
  | "helmet"
  | "jacket"
  | "plate"
  | "robe"
  | "boots"
  | "sandals"
  | "cape"
  | "meat"
  | "stew"
  | "potion"
  | "empty";

type KeywordRule = [glyph: ItemGlyph, keywords: string[]];

// Order matters: more specific names come first ("crossbow" before "bow",
// "dual swords" before "sword").
const RULES: Record<ItemSlot, { rules: KeywordRule[]; fallback: ItemGlyph }> = {
  weapon: {
    rules: [
      ["paw", ["paw", "곰발"]],
      ["swords", ["dual sword", "쌍검"]],
      ["axe", ["axe", "도끼", "halberd", "scythe", "미늘창", "낫"]],
      ["dagger", ["dagger", "단검", "claw", "발톱"]],
      ["crossbow", ["crossbow", "석궁"]],
      ["bow", ["bow", "활"]],
      ["hammer", ["hammer", "망치"]],
      ["mace", ["mace", "철퇴", "flail"]],
      ["staff", ["staff", "지팡이", "스태프"]],
      ["spear", ["spear", "pike", "glaive", "창"]],
      ["sword", ["sword", "검", "blade"]],
    ],
    fallback: "sword",
  },
  offhand: {
    rules: [
      ["empty", ["없음", "none", "양손", "two-hand", "two hand"]],
      ["torch", ["torch", "횃불"]],
      ["shield", ["shield", "방패"]],
      ["book", ["book", "tome", "책", "서적"]],
    ],
    fallback: "shield",
  },
  head: {
    rules: [
      ["hood", ["hood", "cowl", "두건", "후드"]],
      ["helmet", ["helmet", "helm", "투구"]],
    ],
    fallback: "hood",
  },
  chest: {
    rules: [
      ["jacket", ["jacket", "재킷", "자켓"]],
      ["robe", ["robe", "로브"]],
      ["plate", ["armor", "armour", "plate", "갑옷"]],
    ],
    fallback: "jacket",
  },
  shoes: {
    rules: [["sandals", ["sandal", "샌들"]]],
    fallback: "boots",
  },
  cape: { rules: [], fallback: "cape" },
  food: {
    rules: [["stew", ["stew", "soup", "스튜", "수프"]]],
    fallback: "meat",
  },
  potion: { rules: [], fallback: "potion" },
};

export function resolveItemGlyph(
  slot: ItemSlot,
  itemName: string | null | undefined,
): ItemGlyph {
  const name = itemName?.trim().toLowerCase();
  if (!name) return "empty";

  const { rules, fallback } = RULES[slot];
  for (const [glyph, keywords] of rules) {
    if (keywords.some((keyword) => name.includes(keyword))) {
      return glyph;
    }
  }
  return fallback;
}
