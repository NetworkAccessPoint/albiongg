-- CreateTable
CREATE TABLE "Guild" (
    "id" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "allianceTag" TEXT,
    "memberCount" INTEGER,
    "focusSummary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Guild_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Character" (
    "id" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "isFixture" BOOLEAN NOT NULL DEFAULT true,
    "guildId" TEXT,
    "guildRole" TEXT,
    "latestFetchedAt" TIMESTAMP(3),
    "latestFreshness" TEXT NOT NULL DEFAULT 'unknown',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Character_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterSnapshot" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,
    "region" TEXT NOT NULL,
    "freshnessState" TEXT NOT NULL,
    "windowDays" INTEGER NOT NULL DEFAULT 14,
    "killFame" INTEGER NOT NULL,
    "deathFame" INTEGER NOT NULL,
    "pveFame" INTEGER NOT NULL,
    "gatheringFame" INTEGER NOT NULL,
    "soloKills" INTEGER NOT NULL,
    "smallScaleKills" INTEGER NOT NULL,
    "zvzKills" INTEGER NOT NULL,
    "deathsCount" INTEGER NOT NULL,
    "avgPartySize" DOUBLE PRECISION,
    "activeDays14d" INTEGER NOT NULL,
    "recentLoadoutsJson" JSONB NOT NULL,
    "missingFields" TEXT[],
    "rawPayloadJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CharacterSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeaponProfile" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "weaponId" TEXT NOT NULL,
    "weaponName" TEXT NOT NULL,
    "weaponLine" TEXT NOT NULL,
    "usageCount" INTEGER NOT NULL,
    "usageShare" DOUBLE PRECISION NOT NULL,
    "killCount" INTEGER NOT NULL,
    "deathCount" INTEGER NOT NULL,
    "avgItemPower" INTEGER,
    "primaryOffhand" TEXT,
    "primaryHead" TEXT,
    "primaryChest" TEXT,
    "primaryShoes" TEXT,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeaponProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameKnowledgeRecord" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "patchVersion" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "tags" TEXT[],
    "difficulty" TEXT,
    "intendedContent" TEXT[],
    "detailsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameKnowledgeRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterAnalysis" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "analyzerVersion" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "windowDays" INTEGER NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "primaryContentMode" TEXT NOT NULL,
    "likelyContentModesJson" JSONB NOT NULL,
    "preferredWeaponsJson" JSONB NOT NULL,
    "equipmentPatternsJson" JSONB NOT NULL,
    "activitySignalsJson" JSONB NOT NULL,
    "missingDataWarnings" TEXT[],
    "evidenceRefsJson" JSONB NOT NULL,
    "summaryKo" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CharacterAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachingConversation" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoachingConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachingMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "structuredInputJson" JSONB,
    "providerName" TEXT,
    "modelName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoachingMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerPreferenceProfile" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "targetContent" TEXT,
    "partyPreference" TEXT,
    "preferredWeapons" TEXT[],
    "dislikedWeapons" TEXT[],
    "desiredPlaystyle" TEXT,
    "comfortLevel" TEXT,
    "constraints" TEXT[],
    "feedbackNotes" TEXT[],
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerPreferenceProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuildSheet" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "conversationId" TEXT,
    "title" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "sourceDataVersion" TEXT NOT NULL,
    "patchOrDataVersion" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "recommendationJson" JSONB NOT NULL,
    "evidenceRefsJson" JSONB NOT NULL,
    "previousSheetId" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuildSheet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuildSheetFeedback" (
    "id" TEXT NOT NULL,
    "buildSheetId" TEXT NOT NULL,
    "helpful" BOOLEAN NOT NULL,
    "reasonTag" TEXT,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuildSheetFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Guild_externalId_key" ON "Guild"("externalId");

-- CreateIndex
CREATE INDEX "Guild_region_name_idx" ON "Guild"("region", "name");

-- CreateIndex
CREATE INDEX "Character_normalizedName_idx" ON "Character"("normalizedName");

-- CreateIndex
CREATE INDEX "Character_region_normalizedName_idx" ON "Character"("region", "normalizedName");

-- CreateIndex
CREATE UNIQUE INDEX "Character_region_externalId_key" ON "Character"("region", "externalId");

-- CreateIndex
CREATE INDEX "CharacterSnapshot_characterId_fetchedAt_idx" ON "CharacterSnapshot"("characterId", "fetchedAt" DESC);

-- CreateIndex
CREATE INDEX "WeaponProfile_characterId_usageShare_idx" ON "WeaponProfile"("characterId", "usageShare" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "WeaponProfile_characterId_weaponId_key" ON "WeaponProfile"("characterId", "weaponId");

-- CreateIndex
CREATE UNIQUE INDEX "GameKnowledgeRecord_slug_key" ON "GameKnowledgeRecord"("slug");

-- CreateIndex
CREATE INDEX "GameKnowledgeRecord_category_idx" ON "GameKnowledgeRecord"("category");

-- CreateIndex
CREATE INDEX "GameKnowledgeRecord_patchVersion_idx" ON "GameKnowledgeRecord"("patchVersion");

-- CreateIndex
CREATE INDEX "CharacterAnalysis_characterId_createdAt_idx" ON "CharacterAnalysis"("characterId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "CoachingConversation_characterId_updatedAt_idx" ON "CoachingConversation"("characterId", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "CoachingMessage_conversationId_createdAt_idx" ON "CoachingMessage"("conversationId", "createdAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "PlayerPreferenceProfile_characterId_key" ON "PlayerPreferenceProfile"("characterId");

-- CreateIndex
CREATE INDEX "BuildSheet_characterId_version_idx" ON "BuildSheet"("characterId", "version" DESC);

-- CreateIndex
CREATE INDEX "BuildSheet_status_idx" ON "BuildSheet"("status");

-- CreateIndex
CREATE INDEX "BuildSheetFeedback_buildSheetId_createdAt_idx" ON "BuildSheetFeedback"("buildSheetId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSnapshot" ADD CONSTRAINT "CharacterSnapshot_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeaponProfile" ADD CONSTRAINT "WeaponProfile_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterAnalysis" ADD CONSTRAINT "CharacterAnalysis_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterAnalysis" ADD CONSTRAINT "CharacterAnalysis_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "CharacterSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachingConversation" ADD CONSTRAINT "CoachingConversation_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachingMessage" ADD CONSTRAINT "CoachingMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "CoachingConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerPreferenceProfile" ADD CONSTRAINT "PlayerPreferenceProfile_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuildSheet" ADD CONSTRAINT "BuildSheet_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuildSheet" ADD CONSTRAINT "BuildSheet_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "CoachingConversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuildSheet" ADD CONSTRAINT "BuildSheet_previousSheetId_fkey" FOREIGN KEY ("previousSheetId") REFERENCES "BuildSheet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuildSheetFeedback" ADD CONSTRAINT "BuildSheetFeedback_buildSheetId_fkey" FOREIGN KEY ("buildSheetId") REFERENCES "BuildSheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
