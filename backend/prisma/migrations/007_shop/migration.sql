CREATE TABLE IF NOT EXISTS "ShopOrder" (
    "orderId" TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "productId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL CHECK ("amount" > 0),
    "status" TEXT NOT NULL DEFAULT 'PENDING'
        CHECK ("status" IN ('PENDING', 'CONFIRMING', 'DONE', 'FAILED', 'CANCELED')),
    "paymentKey" TEXT UNIQUE,
    "equipped" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    CHECK ("status" NOT IN ('CONFIRMING', 'DONE') OR "paymentKey" IS NOT NULL),
    CHECK (("status" = 'DONE') = ("approvedAt" IS NOT NULL)),
    CHECK (NOT "equipped" OR "status" = 'DONE')
);

-- Idempotency at Toss is scoped to the API key. Never retain that key in the database.
ALTER TABLE "ShopOrder" ADD COLUMN IF NOT EXISTS "keyScope" TEXT;
CREATE INDEX IF NOT EXISTS "ShopOrder_userId_createdAt_idx" ON "ShopOrder" ("userId", "createdAt");
-- A pending order reserves the item. A successful order permanently owns it.
CREATE UNIQUE INDEX IF NOT EXISTS "ShopOrder_active_product_key" ON "ShopOrder" ("userId", "productId")
    WHERE "status" IN ('PENDING', 'CONFIRMING', 'DONE');
