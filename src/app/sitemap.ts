import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = "https://albiongg.uk";
  const paths = ["", "battles", "rankings", "items", "builds", "builder", "market",
    "world", "avalon", "updates", "events", "mobs"];
  const posts = await prisma.officialPost.findMany({
    select: { id: true, updatedAt: true }, orderBy: { publishedAt: "desc" }, take: 10000,
  });
  return [
    ...paths.map(path => ({ url: origin + "/" + path })),
    ...posts.map(post => ({ url: origin + "/updates/" + post.id, lastModified: post.updatedAt })),
  ];
}
