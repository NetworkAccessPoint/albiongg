import type { ReactNode } from "react";
import {
  resolveItemGlyph,
  type ItemGlyph,
  type ItemSlot,
} from "@/lib/albion/item-glyph";

/**
 * AlbionGG's own item glyphs, drawn on a 24x24 grid with a uniform stroke.
 * They depict item families (axe, hood, potion, ...) rather than specific
 * in-game items, and no game artwork is used.
 */
const GLYPH_PATHS: Record<ItemGlyph, ReactNode> = {
  axe: (
    <>
      <path d="M8 21V3" />
      <path d="M8 6.5 16 3.5c3.2 2.6 3.2 8.4 0 11l-8-3" />
      <path d="M6 18.5h4" />
    </>
  ),
  paw: (
    <>
      <path d="M12 12.5c-2.6 0-4.5 2-4.5 4.2 0 1.6 1.2 2.6 2.7 2.6.8 0 1.2-.4 1.8-.4s1 .4 1.8.4c1.5 0 2.7-1 2.7-2.6 0-2.2-1.9-4.2-4.5-4.2z" />
      <ellipse cx="6" cy="10.5" rx="1.4" ry="1.9" />
      <ellipse cx="9.6" cy="6.6" rx="1.4" ry="2" />
      <ellipse cx="14.4" cy="6.6" rx="1.4" ry="2" />
      <ellipse cx="18" cy="10.5" rx="1.4" ry="1.9" />
    </>
  ),
  sword: (
    <>
      <path d="M20 4 9.5 14.5" />
      <path d="M20 4h-4l-8.5 8.5 4 4L20 8z" />
      <path d="m6.5 11.5 6 6" />
      <path d="m8 16-3.5 3.5" />
    </>
  ),
  swords: (
    <>
      <path d="M19.5 3.5 8.5 14.5" />
      <path d="m6.5 12.5 5 5M9 15l-4 4" />
      <path d="M4.5 3.5 15.5 14.5" />
      <path d="m17.5 12.5-5 5M15 15l4 4" />
    </>
  ),
  dagger: (
    <>
      <path d="M20 4c-.5 4-2 7-5 10l-1.5 1.5-5-5L10 9c3-3 6-4.5 10-5z" />
      <path d="m6.5 9.5 8 8" />
      <path d="m9 15-4.5 4.5" />
    </>
  ),
  spear: (
    <>
      <path d="M4 20 14.5 9.5" />
      <path d="M20 4 18.5 11 13 5.5z" />
      <path d="m7 14.5 2.5 2.5" />
    </>
  ),
  bow: (
    <>
      <path d="M8 3c8.5 3 8.5 15 0 18" />
      <path d="M8 3v18" />
      <path d="M3 12h16" />
      <path d="m16 9 3 3-3 3" />
    </>
  ),
  crossbow: (
    <>
      <path d="M12 4v16" />
      <path d="M4 10c3.5-3.5 12.5-3.5 16 0" />
      <path d="m4 10 8 4.5 8-4.5" />
      <path d="M10 20h4" />
    </>
  ),
  hammer: (
    <>
      <path d="M5 20 13 12" />
      <path d="m10.5 6.5 4-4 7 7-4 4z" />
      <path d="m12.5 8.5 3 3" />
    </>
  ),
  mace: (
    <>
      <path d="m5 20 7.5-7.5" />
      <circle cx="15.5" cy="8.5" r="3.8" />
      <path d="M15.5 2.5v2.2M21.5 8.5h-2.2M19.8 4.2l-1.6 1.6M11.2 4.2l1.6 1.6M19.8 12.8l-1.6-1.6" />
    </>
  ),
  staff: (
    <>
      <path d="M5 21 14.5 8.5" />
      <circle cx="16.5" cy="6" r="3" />
      <path d="M12.5 5.5c-1.5 1.5-1.5 4 .5 5.5" />
      <path d="m7.5 15 2 1.5" />
    </>
  ),
  torch: (
    <>
      <path d="M9 13h6l-1.5 8h-3z" />
      <path d="M8 13h8" />
      <path d="M12 3c2.5 2 4 4 4 6.2 0 1.5-.6 2.8-1.5 3.8h-5C8.6 12 8 10.7 8 9.2 8 8 8.6 7 9.5 6.2c.3 1.3 1 2 1.8 2.2C10.8 6.5 11 4.8 12 3z" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 5 5.5v6c0 4.5 3 7.8 7 9.5 4-1.7 7-5 7-9.5v-6z" />
      <path d="M12 3v18M5 11h14" />
    </>
  ),
  book: (
    <>
      <path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5z" />
      <path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19" />
      <path d="M12 7.5v4M10 9.5h4" />
    </>
  ),
  hood: (
    <>
      <path d="M12 3C7.5 3 5 6.5 5 11v6l3 4h8l3-4v-6c0-4.5-2.5-8-7-8z" />
      <path d="M9 12.5C9 10.5 10.3 9 12 9s3 1.5 3 3.5V16c0 1-1.3 2-3 2s-3-1-3-2z" />
    </>
  ),
  helmet: (
    <>
      <path d="M5 19v-7a7 7 0 0 1 14 0v7h-4.5v-5h-5v5z" />
      <path d="M12 5v9" />
      <path d="M5 12h4.5M14.5 12H19" />
    </>
  ),
  jacket: (
    <>
      <path d="M9 3 4 6l2 4.5 1.5-.8V21h9V9.7l1.5.8L20 6l-5-3-3 3z" />
      <path d="M12 6v15" />
      <path d="M7.5 15.5h9" />
    </>
  ),
  plate: (
    <>
      <path d="M7.5 3h3L12 5l1.5-2h3L19 8l-2 2.5V18l-5 3-5-3v-7.5L5 8z" />
      <path d="M12 5v16" />
      <path d="M7 14c1.8 1 3.3 1.3 5 1.3s3.2-.3 5-1.3" />
    </>
  ),
  robe: (
    <>
      <path d="M9 3h6l5 6.5-2.5 2-1-1.2V21h-9V10.3l-1 1.2L4 9.5z" />
      <path d="m9 3 3 5 3-5" />
      <path d="M12 8v13" />
    </>
  ),
  boots: (
    <>
      <path d="M8 3h6v9.5l4.5 3c.9.6 1.5 1.4 1.5 2.5v2H6v-6.5l2-1z" />
      <path d="M6 17.5h14" />
      <path d="M8 7h6" />
    </>
  ),
  sandals: (
    <>
      <path d="M4 19h16v-1c0-1.2-1.3-2-3.5-2H6.5C5 16 4 16.8 4 18z" />
      <path d="M8 16c1-4 4-6 8-6v6" />
      <path d="M11.5 12v4" />
    </>
  ),
  cape: (
    <>
      <path d="M8 4h8l1.5 2.5c1.5 4 2.5 8.5 2.5 13.5l-4-1.5-4 1.5-4-1.5L4 20c0-5 1-9.5 2.5-13.5z" />
      <path d="M9 4c0 1.6 1.3 2.7 3 2.7S15 5.6 15 4" />
      <path d="M12 6.7V20" />
    </>
  ),
  meat: (
    <>
      <path d="M14.5 4c3.3 0 5.5 2.3 5.5 5.3 0 3.7-3.3 6.7-7.2 6.7-1.3 0-2.4-.3-3.3-.9L8 13.5c-.6-.9-1-2-1-3.2C7 6.7 10.5 4 14.5 4z" />
      <path d="m8.7 14.3-2.9 2.9" />
      <path d="M5.8 17.2c-.9-.9-2.3-.3-2.3.9 0 .8.7 1.4 1.4 1.3-.1.8.5 1.5 1.3 1.5 1.2 0 1.8-1.4.9-2.3z" />
      <circle cx="14.5" cy="9.5" r="1.7" />
    </>
  ),
  stew: (
    <>
      <path d="M3.5 11h17c0 4.7-3.3 8.5-8.5 8.5S3.5 15.7 3.5 11z" />
      <path d="M8.5 19.5h7" />
      <path d="M8.5 7.5c0-1.2 1.2-1.2 1.2-2.5M12 7.5c0-1.2 1.2-1.2 1.2-2.5M15.5 7.5c0-1.2 1.2-1.2 1.2-2.5" />
    </>
  ),
  potion: (
    <>
      <path d="M10 3h4M10.5 3v5.2C7.8 9.2 6 11.7 6 14.5 6 18 8.7 21 12 21s6-3 6-6.5c0-2.8-1.8-5.3-4.5-6.3V3" />
      <path d="M6.3 13.5c2-1 3.7 1 5.7 0s3.7-1 5.7 0" />
    </>
  ),
  empty: (
    <>
      <path d="m8 8 8 8M16 8l-8 8" />
    </>
  ),
};

/** Colour families: weapons in gold, armour in steel, consumables by kind. */
const GLYPH_TONE: Record<ItemGlyph, string> = {
  axe: "item-slot--weapon",
  paw: "item-slot--weapon",
  sword: "item-slot--weapon",
  swords: "item-slot--weapon",
  dagger: "item-slot--weapon",
  spear: "item-slot--weapon",
  bow: "item-slot--weapon",
  crossbow: "item-slot--weapon",
  hammer: "item-slot--weapon",
  mace: "item-slot--weapon",
  staff: "item-slot--weapon",
  torch: "item-slot--ember",
  shield: "item-slot--armor",
  book: "item-slot--arcane",
  hood: "item-slot--armor",
  helmet: "item-slot--armor",
  jacket: "item-slot--armor",
  plate: "item-slot--armor",
  robe: "item-slot--armor",
  boots: "item-slot--armor",
  sandals: "item-slot--armor",
  cape: "item-slot--arcane",
  meat: "item-slot--ember",
  stew: "item-slot--ember",
  potion: "item-slot--vital",
  empty: "item-slot--empty",
};

const SIZE_CLASS = {
  sm: "h-6 w-6",
  md: "h-10 w-10",
  lg: "h-12 w-12",
} as const;

interface ItemIconProps {
  slot: ItemSlot;
  itemName: string | null | undefined;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
}

/** Decorative inventory-style tile; the item name is always shown as text. */
export function ItemIcon({
  slot,
  itemName,
  size = "md",
  className = "",
}: ItemIconProps) {
  const glyph = resolveItemGlyph(slot, itemName);

  return (
    <span
      aria-hidden
      data-glyph={glyph}
      className={`item-slot ${GLYPH_TONE[glyph]} ${SIZE_CLASS[size]} ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={size === "sm" ? 1.9 : 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-[68%] w-[68%]"
      >
        {GLYPH_PATHS[glyph]}
      </svg>
    </span>
  );
}
