-- Add phone number search hash columns for field-level encryption
-- These columns store HMAC hashes of phone numbers for encrypted lookups

ALTER TABLE "BatchItem" ADD COLUMN "phoneNumberSearchHash" TEXT;
CREATE INDEX "BatchItem_phoneNumberSearchHash_idx" ON "BatchItem"("phoneNumberSearchHash");

ALTER TABLE "Payment" ADD COLUMN "phoneNumberSearchHash" TEXT;
CREATE INDEX "Payment_phoneNumberSearchHash_idx" ON "Payment"("phoneNumberSearchHash");
