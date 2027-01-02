ALTER TABLE "BattleSummary"
  ADD COLUMN "guildKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "guildsComplete" BOOLEAN NOT NULL DEFAULT false;

-- Legacy summaries kept the top four. Mark possibly truncated rows for repair.
UPDATE "BattleSummary" SET
  "guildKeys" = ARRAY(
    SELECT DISTINCT lower(trim(g->>'name'))
    FROM jsonb_array_elements("topGuilds") g WHERE trim(g->>'name') <> ''
  ),
  "guildsComplete" = jsonb_array_length("topGuilds") < 4;

CREATE INDEX "BattleSummary_guildKeys_idx" ON "BattleSummary" USING GIN ("guildKeys");
