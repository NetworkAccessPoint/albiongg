import { notFound } from "next/navigation";
import { CoachWorkspace } from "@/components/coach-workspace";
import { syncAndGetCharacterProfile } from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const VALID_REGIONS = new Set(["americas", "europe", "asia"]);

export default async function CharacterCoachPage({
  params,
}: {
  params: Promise<{ region: string; name: string }>;
}) {
  const { region, name } = await params;
  if (!VALID_REGIONS.has(region)) {
    notFound();
  }

  const profile = await syncAndGetCharacterProfile(
    region as AlbionRegion,
    decodeURIComponent(name),
  );
  if (!profile) {
    notFound();
  }

  const env = getServerEnv();

  return (
    <CoachWorkspace profile={profile} aiProviderMode={env.AI_COACH_PROVIDER} />
  );
}
