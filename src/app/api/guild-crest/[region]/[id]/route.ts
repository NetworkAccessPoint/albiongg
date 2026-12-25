import { z } from "zod";
import { guildLogo } from "@/lib/albion/gameinfo";

const params = z.object({
  region: z.enum(["asia", "europe", "americas"]),
  id: z.string().regex(/^[a-zA-Z0-9_-]{22}$/),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ region: string; id: string }> },
) {
  const query = params.safeParse(await context.params);
  if (!query.success) return new Response(null, { status: 400 });
  const { region, id } = query.data;
  const logo = await guildLogo(region, id).catch(() => null);
  const headers = new Headers({ "Cache-Control": "public, max-age=300" });
  if (logo) headers.set("Location", logo);
  return new Response(null, { status: logo ? 302 : 204, headers });
}
