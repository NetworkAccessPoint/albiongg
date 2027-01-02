import { expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { archiveVisitors } from "@/lib/visitor-archive";

it("rolls up expired KST days once, keeps today's visitors and expires totals after 30 days", async () => {
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`CREATE TEMP TABLE "ApiCache" (LIKE public."ApiCache" INCLUDING ALL) ON COMMIT DROP`;
    const midnight = Date.parse("2027-01-01T00:00:00+09:00");
    for (const [id, day, offset] of [["a","2026-12-31",0],["b","2026-12-31",0],["c","2027-01-01",1]] as const) {
      await tx.$executeRaw`INSERT INTO "ApiCache" (key,category,payload,"updatedAt","expiresAt")
        VALUES (${id},${"visitors:v2:"+day},'{}',now(),${new Date(midnight+offset*86400000)})`;
    }
    const rows = () => tx.$queryRaw`SELECT key, payload FROM "ApiCache" ORDER BY key`;
    await archiveVisitors(tx, midnight-1);
    expect(await rows()).toHaveLength(3);
    await archiveVisitors(tx, midnight);
    await archiveVisitors(tx, midnight+100);
    expect(await rows()).toEqual([{key:"c",payload:{}},{key:"visitors:daily:2026-12-31",payload:{total:2}}]);
    await archiveVisitors(tx, midnight+30*86400000);
    expect(await rows()).toEqual([{key:"visitors:daily:2027-01-01",payload:{total:1}}]);
  });
});
