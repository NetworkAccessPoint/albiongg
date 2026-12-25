import { CharacterSearchPanel } from "@/components/character-search-panel";
import { searchCharacters } from "@/lib/albion/character-service";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  return <CharacterSearchPanel initialFixtures={await searchCharacters("")} />;
}
