import { redirect } from "next/navigation";

export default async function LegacyCoach({ params }: {
  params: Promise<{ region: string; name: string }>;
}) {
  const { region, name } = await params;
  redirect(`/characters/${encodeURIComponent(region)}/${encodeURIComponent(name)}#analysis`);
}
