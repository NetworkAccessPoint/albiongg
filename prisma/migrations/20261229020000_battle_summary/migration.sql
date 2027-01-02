CREATE TABLE "BattleSummary" (
    "region" TEXT NOT NULL,
    "battleId" BIGINT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "playerCount" INTEGER NOT NULL,
    "totalFame" BIGINT NOT NULL,
    "totalKills" INTEGER NOT NULL,
    "topGuilds" JSONB NOT NULL,
    CONSTRAINT "BattleSummary_pkey" PRIMARY KEY ("region", "battleId")
);
CREATE INDEX "BattleSummary_region_startTime_idx" ON "BattleSummary"("region", "startTime" DESC);
CREATE INDEX "BattleSummary_startTime_idx" ON "BattleSummary"("startTime");
