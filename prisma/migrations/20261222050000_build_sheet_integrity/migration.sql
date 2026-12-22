-- Repair data written before saves were serialized: renumber duplicate
-- versions per character and keep only the newest sheet active, so the unique
-- index below can be created on existing databases.
WITH ranked AS (
  SELECT "id",
         ROW_NUMBER() OVER (
           PARTITION BY "characterId"
           ORDER BY "version" ASC, "createdAt" ASC, "id" ASC
         ) AS "nextVersion"
  FROM "BuildSheet"
)
UPDATE "BuildSheet" AS b
SET "version" = ranked."nextVersion"
FROM ranked
WHERE b."id" = ranked."id" AND b."version" <> ranked."nextVersion";

UPDATE "BuildSheet" AS b
SET "status" = 'superseded'
WHERE b."status" = 'active'
  AND EXISTS (
    SELECT 1 FROM "BuildSheet" AS newer
    WHERE newer."characterId" = b."characterId"
      AND newer."status" = 'active'
      AND newer."version" > b."version"
  );

-- DropIndex
DROP INDEX "BuildSheet_characterId_version_idx";

-- AlterTable
ALTER TABLE "CoachingMessage" ADD COLUMN     "sourceDataVersion" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "BuildSheet_characterId_version_key" ON "BuildSheet"("characterId", "version");
