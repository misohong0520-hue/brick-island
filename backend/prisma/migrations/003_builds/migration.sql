ALTER TABLE "Checkpoint"
    ADD COLUMN IF NOT EXISTS "stock" JSONB NOT NULL DEFAULT '{"stone":0,"plank":0,"window":0,"roof":0,"lamp":0,"cabin":0}'::jsonb,
    ADD COLUMN IF NOT EXISTS "builds" JSONB NOT NULL DEFAULT '[]'::jsonb;
