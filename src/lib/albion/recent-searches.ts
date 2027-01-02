import { z } from "zod";

const search = z.object({
  name: z.string().trim().min(1).max(64),
  server: z.enum(["asia", "europe", "americas", "all"]),
  kind: z.enum(["character", "guild", "profile"]).default("character"),
}).refine(item => item.kind === "character" || item.server !== "all");
export type RecentSearch = z.infer<typeof search>;

export function searchHref({ name, server, kind }: RecentSearch) {
  if (kind === "profile") return "/characters/" + server + "/" + encodeURIComponent(name);
  return kind === "guild"
    ? "/battles?" + new URLSearchParams({ region: server, guild: name })
    : "/live?" + new URLSearchParams({ region: server, q: name });
}

export function recentSearches(raw: unknown) {
  const items: RecentSearch[] = [];
  if (!Array.isArray(raw)) return items;
  for (const value of raw) {
    const parsed = search.safeParse(value);
    if (!parsed.success) continue;
    const { name, server, kind } = parsed.data;
    if (!items.some(i => i.server === server && i.kind === kind && i.name.toLowerCase() === name.toLowerCase()))
      items.push(parsed.data);
    if (items.length === 6) break;
  }
  return items;
}
