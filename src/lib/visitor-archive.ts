import type { Prisma } from "@prisma/client";

// Move only expired keys. Concurrent workers cannot consume the same row twice.
export async function archiveVisitors(db: Prisma.TransactionClient, now: number) {
  const at = new Date(now);
  await db.$executeRaw`
    WITH expired AS (
      DELETE FROM "ApiCache" WHERE category LIKE 'visitors:v2:%' AND "expiresAt" <= ${at}
      RETURNING category, "expiresAt"
    )
    INSERT INTO "ApiCache" (key, category, payload, "expiresAt", "updatedAt")
    SELECT 'visitors:daily:' || right(category, 10), 'visitors:daily',
           jsonb_build_object('total', count(*)), max("expiresAt") + interval '30 days', ${at}
    FROM expired GROUP BY category
    ON CONFLICT (key) DO UPDATE SET
      payload = jsonb_build_object('total', ("ApiCache".payload->>'total')::bigint +
                                           (excluded.payload->>'total')::bigint),
      "updatedAt" = excluded."updatedAt"`;
  await db.$executeRaw`DELETE FROM "ApiCache" WHERE category = 'visitors:daily' AND "expiresAt" <= ${at}`;
}
