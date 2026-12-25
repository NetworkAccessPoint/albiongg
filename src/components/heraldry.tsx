"use client";

import { useState } from "react";
import Image from "next/image";
import type { AlbionRegion } from "@/lib/albion/types";

export function GuildCrest({
  region,
  guildId,
  name,
  size = 44,
}: {
  region: AlbionRegion;
  guildId?: string | null;
  name: string;
  size?: number;
}) {
  const [loaded, setLoaded] = useState<string>();
  if (!guildId || !/^[a-zA-Z0-9_-]{22}$/.test(guildId)) return null;
  const src = `/api/guild-crest/${region}/${guildId}`;
  return (
    <Image
      key={src}
      src={src}
      unoptimized
      alt={name + " 길드 문장"}
      width={size}
      height={size}
      className={
        loaded === src
          ? "inline-block shrink-0 align-middle"
          : "pointer-events-none absolute opacity-0"
      }
      onLoad={() => setLoaded(src)}
      onError={() => setLoaded(undefined)}
    />
  );
}
