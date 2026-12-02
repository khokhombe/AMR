-- ===========================================
-- PHASE 1: MULTI-TENANCY ISOLATION FIXES
-- ===========================================
-- This migration adds organizationId to Batch and Payment tables
-- for proper multi-tenant data isolation

-- ===========================================
-- 1. Add organizationId to Batch table
-- ===========================================
ALTER TABLE "Batch" 
ADD COLUMN "organizationId" TEXT NOT NULL DEFAULT 'default-org';

-- Create foreign key constraint to Organization
ALTER TABLE "Batch"
ADD CONSTRAINT "Batch_organizationId_fkey" 
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") 
ON DELETE CASCADE ON UPDATE CASCADE;

-- Create index for org-based queries
CREATE INDEX "Batch_organizationId_idx" ON "Batch"("organizationId");

-- ===========================================
-- 2. Add organizationId to Payment table
-- ===========================================
ALTER TABLE "Payment"
ADD COLUMN "organizationId" TEXT NOT NULL DEFAULT 'default-org';

-- Create foreign key constraint to Organization
ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- Create index for org-based queries
CREATE INDEX "Payment_organizationId_idx" ON "Payment"("organizationId");

-- ===========================================
-- 3. Make User.organizationId required
-- ===========================================
-- First, set all NULL organizationIds to 'default-org'
UPDATE "User" SET "organizationId" = 'default-org' WHERE "organizationId" IS NULL;

-- Then make the column NOT NULL
ALTER TABLE "User"
ALTER COLUMN "organizationId" SET NOT NULL;

-- ===========================================
-- 4. Update foreign key constraints for User
-- ===========================================
-- Drop the old nullable constraint if it exists
ALTER TABLE "User"
DROP CONSTRAINT IF EXISTS "User_organizationId_fkey";

-- Add new constraint with CASCADE delete
ALTER TABLE "User"
ADD CONSTRAINT "User_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- ===========================================
-- 5. Ensure default-org exists
-- ===========================================
-- This is a safety insert - if it fails, the org already exists
INSERT INTO "Organization" (id, name, slug, plan, "subscriptionStatus", "createdAt", "updatedAt")
VALUES ('default-org', 'Default Organization', 'default-org', 'FREE', 'ACTIVE', NOW(), NOW())
ON CONFLICT DO NOTHING;
