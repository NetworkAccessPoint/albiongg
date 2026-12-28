-- CreateTable
CREATE TABLE IF NOT EXISTS "ApiCache" (
    "key" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApiCache_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ApiCache_category_idx" ON "ApiCache"("category");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ApiCache_expiresAt_idx" ON "ApiCache"("expiresAt");
