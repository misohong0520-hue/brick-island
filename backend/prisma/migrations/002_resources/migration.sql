ALTER TABLE "Checkpoint"
    ADD COLUMN IF NOT EXISTS "inventory" JSONB NOT NULL DEFAULT '{"wood":0,"stone":0,"leaf":0,"gold":0}'::jsonb,
    ADD COLUMN IF NOT EXISTS "depleted" JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS "selected" INTEGER NOT NULL DEFAULT 0 CHECK ("selected" BETWEEN 0 AND 5);
