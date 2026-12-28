import { parseBonuses } from "@/lib/albion/bonuses";
import { sourceUrl } from "@/lib/albion/bonus-servers";

export async function GET(request: Request) {
  const region = new URL(request.url).searchParams.get("region");
  if (region !== "asia" && region !== "europe" && region !== "americas")
    return Response.json(null, { status: 400 });
  try {
    const res = await fetch(sourceUrl(region), {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
      redirect: "error",
    });
    if (res.ok) {
      const data = parseBonuses(await res.text(), region, Date.now());
      if (data) return Response.json(data);
    }
  } catch {}
  return Response.json(null, { status: 503 });
}
