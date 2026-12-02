-- Add Payment Retry & Failure Recovery columns to Payment table
ALTER TABLE "Payment" 
ADD COLUMN "retryCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "maxRetries" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN "nextRetryAt" TIMESTAMP(3),
ADD COLUMN "lastRetryAt" TIMESTAMP(3),
ADD COLUMN "retryReason" TEXT,
ADD COLUMN "retryStrategy" TEXT NOT NULL DEFAULT 'exponential',
ADD COLUMN "backoffDelayMs" INTEGER NOT NULL DEFAULT 1000,
ADD COLUMN "failureReasons" JSONB,
ADD COLUMN "isDeadLettered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "deadLetteredAt" TIMESTAMP(3),
ADD COLUMN "deadLetterReason" TEXT,
ADD COLUMN "recoveryAttempt" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "fallbackProvider" TEXT;

-- Create indices for common retry queries
CREATE INDEX "Payment_nextRetryAt_idx" ON "Payment"("nextRetryAt");
CREATE INDEX "Payment_isDeadLettered_idx" ON "Payment"("isDeadLettered");
CREATE INDEX "Payment_retryCount_idx" ON "Payment"("retryCount");

-- Create PaymentRetryLog table to track each retry attempt
CREATE TABLE "PaymentRetryLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "paymentId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "retryStrategy" TEXT NOT NULL,
    "delayMs" INTEGER NOT NULL,
    "triggeredBy" TEXT NOT NULL,
    "triggeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "providerId" TEXT,
    "provider" TEXT,
    "phoneNumber" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "statusCode" INTEGER,
    "responseCode" TEXT,
    "responseMessage" TEXT,
    "providerResponse" JSONB,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaymentRetryLog_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Create indices on PaymentRetryLog
CREATE INDEX "PaymentRetryLog_paymentId_idx" ON "PaymentRetryLog"("paymentId");
CREATE INDEX "PaymentRetryLog_attemptNumber_idx" ON "PaymentRetryLog"("attemptNumber");
CREATE INDEX "PaymentRetryLog_triggeredBy_idx" ON "PaymentRetryLog"("triggeredBy");
CREATE INDEX "PaymentRetryLog_success_idx" ON "PaymentRetryLog"("success");
CREATE INDEX "PaymentRetryLog_createdAt_idx" ON "PaymentRetryLog"("createdAt");
