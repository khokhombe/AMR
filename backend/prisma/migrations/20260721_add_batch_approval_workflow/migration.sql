-- Add batch approval workflow (maker-checker)

-- 1. Add new statuses to BatchStatus enum
ALTER TYPE "BatchStatus" ADD VALUE 'PENDING_APPROVAL' AFTER 'UPLOADED';
ALTER TYPE "BatchStatus" ADD VALUE 'APPROVED' AFTER 'PENDING_APPROVAL';

-- 2. Create BatchApproval table
CREATE TABLE "BatchApproval" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BatchApproval_pkey" PRIMARY KEY ("id")
);

-- 3. Create indexes
CREATE INDEX "BatchApproval_batchId_idx" ON "BatchApproval"("batchId");
CREATE INDEX "BatchApproval_userId_idx" ON "BatchApproval"("userId");
CREATE INDEX "BatchApproval_decision_idx" ON "BatchApproval"("decision");

-- 4. Add foreign keys
ALTER TABLE "BatchApproval" ADD CONSTRAINT "BatchApproval_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BatchApproval" ADD CONSTRAINT "BatchApproval_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
