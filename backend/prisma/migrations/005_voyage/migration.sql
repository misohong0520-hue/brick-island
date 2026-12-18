ALTER TABLE "Checkpoint"
    ADD COLUMN IF NOT EXISTS "voyage" JSONB NOT NULL DEFAULT '{"car":false,"boat":false,"discovered":false,"cleared":false,"relics":0,"bladeRank":0,"armorRank":0,"veins":[0,0,0],"bossReady":0}'::jsonb;
