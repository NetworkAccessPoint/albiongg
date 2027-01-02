CREATE TABLE "OfficialPost" (
    "id" TEXT PRIMARY KEY,
    "hash" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "OfficialPost_publishedAt_idx" ON "OfficialPost"("publishedAt" DESC);
