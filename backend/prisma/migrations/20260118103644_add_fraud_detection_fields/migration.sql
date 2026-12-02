-- AlterTable
ALTER TABLE "Batch" ADD COLUMN     "flaggedForReview" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "fraudRiskScore" INTEGER;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "actionUrl" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "processedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "WebhookEndpoint" ADD COLUMN     "failureCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastStatus" INTEGER;
