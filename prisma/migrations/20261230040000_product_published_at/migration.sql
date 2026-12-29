-- AlterTable
ALTER TABLE "products" ADD COLUMN     "published_at" TIMESTAMP(3);

-- Products already on the store
UPDATE "products" SET "published_at" = "created_at" WHERE "status" = 'published';
