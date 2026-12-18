ALTER TABLE "Checkpoint"
    ADD COLUMN IF NOT EXISTS "adventure" JSONB NOT NULL DEFAULT '{"elapsed":0,"health":100,"hunger":100,"food":2,"gems":0,"blade":false,"armor":false,"xp":0,"kills":0,"opened":[],"claimed":[],"respawns":[0,0,0]}'::jsonb;
