import { expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

vi.mock("@/lib/db", () => ({ prisma: { officialPost: {
  findMany: async () => [{id:"9234",updatedAt:new Date(0)}],
} } }));

it("publishes canonical sections and translated posts without search terms or API endpoints", async () => {
  expect(robots().sitemap).toBe("https://albiongg.uk/sitemap.xml");
  const urls = (await sitemap()).map(row => row.url);
  expect(urls).toContain("https://albiongg.uk/updates/9234");
  expect(urls).toContain("https://albiongg.uk/battles");
  expect(new Set(urls).size).toBe(urls.length);
  expect(urls.every(url => !/\?|\/api\/|\/live/.test(url))).toBe(true);
});
