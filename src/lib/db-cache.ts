import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function getDbCache<T>(key: string): Promise<{
  payload: T;
  updatedAt: Date;
} | null> {
  try {
    const row = await prisma.apiCache.findUnique({ where: { key } });
    if (!row) return null;
    if (row.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    return {
      payload: row.payload as unknown as T,
      updatedAt: row.updatedAt,
    };
  } catch {
    return null;
  }
}

export async function setDbCache(
  key: string,
  category: string,
  payload: unknown,
  ttlMs: number,
): Promise<void> {
  try {
    const expiresAt = new Date(Date.now() + ttlMs);
    await prisma.apiCache.upsert({
      where: { key },
      update: {
        category,
        payload: payload as Prisma.InputJsonValue,
        expiresAt,
      },
      create: {
        key,
        category,
        payload: payload as Prisma.InputJsonValue,
        expiresAt,
      },
    });
  } catch {
    // Cache writes are best-effort and must never break requests
  }
}

export async function pruneExpiredDbCache(): Promise<number> {
  try {
    const res = await prisma.apiCache.deleteMany({
      // The service check archives visitor totals before deleting their keys.
      where: { expiresAt: { lt: new Date() }, NOT: { category: { startsWith: "visitors:v2:" } } },
    });
    return res.count;
  } catch {
    return 0;
  }
}
