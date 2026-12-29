-- CreateEnum
CREATE TYPE "PaymentType" AS ENUM ('charge', 'refund');

-- CreateEnum
CREATE TYPE "PaymentAttemptStatus" AS ENUM ('pending', 'succeeded', 'failed');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "payment_expires_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "type" "PaymentType" NOT NULL DEFAULT 'charge',
    "status" "PaymentAttemptStatus" NOT NULL DEFAULT 'pending',
    "amount" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "intention_id" TEXT,
    "gateway_order_id" TEXT,
    "gateway_ref" TEXT,
    "checkout_url" TEXT,
    "cart_token" TEXT,
    "raw_response" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_reference_key" ON "payments"("reference");

-- CreateIndex
CREATE INDEX "payments_order_id_idx" ON "payments"("order_id");

-- CreateIndex
CREATE INDEX "payments_cart_token_idx" ON "payments"("cart_token");

-- CreateIndex
CREATE INDEX "orders_status_payment_expires_at_idx" ON "orders"("status", "payment_expires_at");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

