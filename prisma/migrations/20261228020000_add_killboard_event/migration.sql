-- CreateTable
CREATE TABLE IF NOT EXISTS "KillboardEvent" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "eventId" INTEGER NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "scale" TEXT NOT NULL,
    "participants" INTEGER NOT NULL DEFAULT 1,
    "totalKillFame" INTEGER NOT NULL DEFAULT 0,
    "killerWeapon" TEXT,
    "killerOffhand" TEXT,
    "killerHead" TEXT,
    "killerArmor" TEXT,
    "killerShoes" TEXT,
    "killerCape" TEXT,
    "killerIcon" TEXT,
    "killerIp" INTEGER,
    "victimWeapon" TEXT,
    "victimOffhand" TEXT,
    "victimHead" TEXT,
    "victimArmor" TEXT,
    "victimShoes" TEXT,
    "victimCape" TEXT,
    "victimIcon" TEXT,
    "victimIp" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KillboardEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "KillboardEvent_region_eventId_key" ON "KillboardEvent"("region", "eventId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "KillboardEvent_region_timestamp_idx" ON "KillboardEvent"("region", "timestamp" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "KillboardEvent_region_scale_timestamp_idx" ON "KillboardEvent"("region", "scale", "timestamp" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "KillboardEvent_region_killerWeapon_idx" ON "KillboardEvent"("region", "killerWeapon");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "KillboardEvent_region_victimWeapon_idx" ON "KillboardEvent"("region", "victimWeapon");
