-- Order numbers come from a sequence: unique, increasing, never reused (FR-016).
-- It starts after the highest number already used.
CREATE SEQUENCE "order_number_seq" START WITH 100001;
SELECT setval('order_number_seq', GREATEST((SELECT MAX("number") FROM "orders"), 100000));

-- AlterTable
ALTER TABLE "carts" ADD COLUMN     "delivery" JSONB;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "access_token" TEXT,
ADD COLUMN     "checkout_key" TEXT,
ALTER COLUMN "number" SET DEFAULT nextval('order_number_seq'::regclass);

-- CreateTable
CREATE TABLE "order_events" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "from_status" "OrderStatus",
    "to_status" "OrderStatus" NOT NULL,
    "actor" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "order_events_order_id_idx" ON "order_events"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_access_token_key" ON "orders"("access_token");

-- CreateIndex
CREATE UNIQUE INDEX "orders_checkout_key_key" ON "orders"("checkout_key");

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

