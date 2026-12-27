import { battles, guild, player } from "@/lib/albion/battles";
import { notFound } from "next/navigation";
import { CoachWorkspace } from "@/components/coach-workspace";
import { syncAndGetCharacterProfile } from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const VALID_REGIONS = new Set(["americas", "europe", "asia"]);

export default async function CharacterCoachPage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ battle?: string; source?: string }>;
  params: Promise<{ region: string; name: string }>;
}) {
  const { region, name } = await params;
  const { battle, source } = await searchParams;
  if (!VALID_REGIONS.has(region)) {
    notFound();
  }

  const profile = await syncAndGetCharacterProfile(
    region as AlbionRegion,
    decodeURIComponent(name),
    { allowLive: source === "live" },
  );
  if (!profile) {
    notFound();
  }
  const selected =
    profile.character.isFixture &&
    profile.character.name === player &&
    profile.character.guild?.name === guild
      ? battles.find((b) => b.id === battle)
      : undefined;
  const env = getServerEnv();

  return (
    <CoachWorkspace
      key={selected?.id}
      battle={selected}
      profile={profile}
      aiProviderMode={env.AI_COACH_PROVIDER}
    />
  );
}
