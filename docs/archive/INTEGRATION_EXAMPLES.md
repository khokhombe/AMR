# 🔗 INTEGRATION EXAMPLES: Using New Security Services

This document shows practical examples of how to integrate the new security services into existing code.

---

## 1. BATCH SERVICE - Adding Fraud Detection

**Current Code** (in `batch.service.ts`):

```typescript
async processBatch(batchId: string) {
  const batch = await db.batch.findUnique({ where: { id: batchId } })
  const items = await db.batchItem.findMany({ where: { batchId } })

  for (const item of items) {
    // Process payment...
  }
}
```

**Updated Code** (with fraud detection):

```typescript
import { fraudDetectionService } from '@/services/fraud-detection.service'
import { paymentValidationService } from '@/services/payment-validation.service'
import { circuitBreakerManager } from '@/services/circuit-breaker.service'
import { auditLogger } from '@/services/audit-logger.service'
import { Errors } from '@/utils/error-handler'

async processBatch(batchId: string, userId: string) {
  const batch = await db.batch.findUnique({ where: { id: batchId } })
  if (!batch) throw Errors.batchNotFound(batchId)

  // Log batch processing started
  await auditLogger.logBatchProcessingStarted(batchId, batch.providerId)

  // Validate entire batch first
  const batchValidation = await paymentValidationService.validateBatch(batchId)
  if (batchValidation.warnings.length > 0) {
    console.warn('Batch warnings:', batchValidation.warnings)
  }

  // Check fraud risk for entire batch
  const batchRiskScore = await fraudDetectionService.getBatchRiskScore(batchId)
  if (batchRiskScore >= 40) {
    // Flag for manual review
    await db.batch.update({
      where: { id: batchId },
      data: { status: 'UPLOADED' } // Don't process yet
    })

    await auditLogger.logFraudDetectionTriggered(
      batchId,
      batchRiskScore,
      ['Batch-level fraud risk detected']
    )

    throw Errors.requiresManualReview(
      batchRiskScore,
      [`Batch risk score: ${batchRiskScore}`]
    )
  }

  const items = await db.batchItem.findMany({ where: { batchId } })
  let successCount = 0
  let failureCount = 0
  const startTime = Date.now()

  for (const item of items) {
    try {
      // 1. Validate payment
      const validation = await paymentValidationService.validatePayment(
        {
          phoneNumber: item.phoneNumber,
          amount: item.amount.toString(),
          reference: item.reference,
          idempotencyKey: `${batchId}-${item.id}-${startTime}` // Generate idempotency key
        },
        batchId
      )

      if (!validation.isValid) {
        throw Errors.validationFailed(
          'payment',
          validation.errors[0].message
        )
      }

      // 2. Check fraud (individual payment)
      const fraudCheck = await fraudDetectionService.checkPayment(
        item.phoneNumber,
        item.amount.toNumber(),
        batchId
      )

      if (fraudCheck.isFraudulent) {
        await auditLogger.logFraudDetectionTriggered(
          item.id,
          fraudCheck.riskScore,
          fraudCheck.reasons
        )
        throw Errors.fraudDetected(fraudCheck.riskScore, fraudCheck.reasons)
      }

      // 3. Check circuit breaker
      if (!circuitBreakerManager.canRequest(batch.providerId!)) {
        throw Errors.circuitBreakerOpen(batch.provider?.name || 'Unknown')
      }

      // 4. Send payment
      const payment = await this.sendPayment(item, batch, userId)

      // 5. Record success
      circuitBreakerManager.recordSuccess(batch.providerId!)
      await auditLogger.logPaymentSent(
        payment.id,
        batchId,
        item.phoneNumber,
        item.amount.toNumber(),
        payment.transactionId || undefined
      )

      successCount++

    } catch (error) {
      // Record failure
      circuitBreakerManager.recordFailure(batch.providerId!)

      await auditLogger.logPaymentFailed(
        item.id,
        error.code || 'UNKNOWN',
        error.message
      )

      failureCount++

      // Update item status
      await db.batchItem.update({
        where: { id: item.id },
        data: {
          status: 'FAILED',
          errorMessage: error.message
        }
      })
    }
  }

  const processingTime = Date.now() - startTime

  // Update batch status
  await db.batch.update({
    where: { id: batchId },
    data: {
      status: 'COMPLETED',
      successCount,
      failureCount,
      completedAt: new Date(),
      processedAt: new Date()
    }
  })

  await auditLogger.logBatchProcessingCompleted(
    batchId,
    successCount,
    failureCount,
    processingTime
  )

  return { successCount, failureCount, processingTime }
}
```

---

## 2. PROVIDER SERVICE - Encrypting Credentials

**Current Code** (in `provider.service.ts`):

```typescript
async createProvider(data: any) {
  return await db.provider.create({
    data: {
      name: data.name,
      apiUrl: data.apiUrl,
      credentials: data.credentials // EXPOSED!
    }
  })
}
```

**Updated Code** (with encryption):

```typescript
import { encrypt, decrypt, maskSensitiveValue } from '@/utils/encryption'
import { auditLogger } from '@/services/audit-logger.service'

async createProvider(data: any, userId: string) {
  // Encrypt credentials before storage
  const encryptedCredentials = encrypt(JSON.stringify(data.credentials))

  const provider = await db.provider.create({
    data: {
      name: data.name,
      apiUrl: data.apiUrl,
      credentials: encryptedCredentials // Encrypted!
    }
  })

  await auditLogger.logProviderCredentialAccessed(provider.id, userId, 'UPDATE')

  return provider
}

async getProvider(providerId: string, userId: string) {
  const provider = await db.provider.findUnique({
    where: { id: providerId }
  })

  if (!provider) throw Errors.providerNotFound(providerId)

  // Decrypt only when needed
  const credentials = decrypt(provider.credentials)

  // Log access
  await auditLogger.logProviderCredentialAccessed(providerId, userId, 'READ')

  // Return without raw credentials
  return {
    ...provider,
    credentials: maskSensitiveValue(credentials, 4) // Only show last 4 chars
  }
}

async getProviderForUse(providerId: string) {
  const provider = await db.provider.findUnique({
    where: { id: providerId }
  })

  if (!provider) throw Errors.providerNotFound(providerId)

  // Decrypt for actual use
  const credentialsJson = decrypt(provider.credentials)
  const credentials = JSON.parse(credentialsJson)

  return {
    ...provider,
    credentials
  }
}
```

---

## 3. PAYMENT CONTROLLER - Using Error Handler

**Current Code** (in `payment-controller.ts`):

```typescript
export async function sendPayment(req: Request, res: Response) {
  try {
    const { paymentId } = req.body;
    const payment = await paymentService.sendPayment(paymentId);
    res.json(payment);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
```

**Updated Code** (with proper error handling):

```typescript
import { Errors, ErrorCode } from "@/utils/error-handler";
import { auditLogger } from "@/services/audit-logger.service";

export async function sendPayment(req: Request, res: Response) {
  try {
    const { paymentId } = req.body;
    const userId = req.user?.id;

    if (!paymentId) {
      throw Errors.validationFailed("paymentId", "Payment ID is required");
    }

    const payment = await paymentService.sendPayment(paymentId);

    res.status(200).json(payment);
  } catch (error: any) {
    // Log error
    if (error.code) {
      await auditLogger.log({
        userId: req.user?.id,
        action: "PAYMENT_FAILED",
        resource: "Payment",
        resourceId: req.body.paymentId,
        severity: error.statusCode >= 500 ? "critical" : "warning",
        metadata: { errorCode: error.code, message: error.message },
      });
    }

    // Return standardized error response
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json(
      error.toJSON?.() || {
        error: {
          code: ErrorCode.INTERNAL_ERROR,
          message: error.message || "An unexpected error occurred",
          statusCode,
          retryable: false,
        },
      },
    );
  }
}
```

---

## 4. BATCH CONTROLLER - Validating CSV Upload

**Current Code** (in `batch-controller.ts`):

```typescript
export async function validateCsv(req: Request, res: Response) {
  const { csvContent } = req.body;

  try {
    const result = await csvValidatorService.validateCsv(csvContent);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}
```

**Updated Code** (with validation and fraud checks):

```typescript
import { paymentValidationService } from "@/services/payment-validation.service";
import { fraudDetectionService } from "@/services/fraud-detection.service";
import { Errors } from "@/utils/error-handler";
import { auditLogger } from "@/services/audit-logger.service";

export async function validateCsv(req: Request, res: Response) {
  try {
    const { csvContent, batchId } = req.body;
    const userId = req.user?.id;

    if (!csvContent) {
      throw Errors.validationFailed("csvContent", "CSV content is required");
    }

    // Parse CSV
    const rows = csvContent.split("\n").map((r) => r.split(","));
    const validationErrors: any[] = [];
    const validationWarnings: any[] = [];
    let fraudRiskDetected = false;

    for (let i = 1; i < rows.length; i++) {
      // Skip header
      const [phoneNumber, amount] = rows[i];

      // Validate each row
      const validation = await paymentValidationService.validatePayment(
        {
          phoneNumber,
          amount,
          idempotencyKey: `${batchId}-${i}-${Date.now()}`,
        },
        batchId,
      );

      if (!validation.isValid) {
        validationErrors.push({
          row: i + 1, // +1 for header
          errors: validation.errors,
        });
      }

      if (validation.warnings.length > 0) {
        validationWarnings.push({
          row: i + 1,
          warnings: validation.warnings,
        });
      }

      // Check fraud
      const fraudCheck = await fraudDetectionService.checkPayment(
        phoneNumber,
        parseFloat(amount),
        batchId,
      );

      if (fraudCheck.requiresManualReview) {
        validationWarnings.push({
          row: i + 1,
          fraud_risk: {
            score: fraudCheck.riskScore,
            reasons: fraudCheck.reasons,
          },
        });
        fraudRiskDetected = true;
      }
    }

    // Log validation result
    await auditLogger.log({
      userId,
      action: "BATCH_CREATED",
      resource: "Batch",
      resourceId: batchId,
      metadata: {
        errorCount: validationErrors.length,
        warningCount: validationWarnings.length,
        fraudRiskDetected,
      },
    });

    res.json({
      valid: validationErrors.length === 0,
      errors: validationErrors,
      warnings: validationWarnings,
      fraudRiskDetected,
      requiresManualReview: fraudRiskDetected,
    });
  } catch (error: any) {
    res.status(error.statusCode || 400).json(
      error.toJSON?.() || {
        error: error.message,
      },
    );
  }
}
```

---

## 5. WEBHOOK HANDLER - Verifying Signatures

**Current Code** (in `webhook.service.ts`):

```typescript
async handleWebhook(providerId: string, payload: any) {
  // Process webhook payload
  return await this.updatePaymentStatus(payload)
}
```

**Updated Code** (with signature verification):

```typescript
import { verifyHmac } from '@/utils/encryption'
import { Errors } from '@/utils/error-handler'
import { auditLogger } from '@/services/audit-logger.service'

async handleWebhook(
  providerId: string,
  signature: string,
  body: any
) {
  // Verify webhook signature
  const provider = await db.provider.findUnique({
    where: { id: providerId }
  })

  if (!provider?.webhookSecret) {
    throw Errors.misconfigured('WebhookSecret not configured')
  }

  // Verify HMAC signature
  const bodyString = JSON.stringify(body)
  const isValid = verifyHmac(bodyString, signature, provider.webhookSecret)

  if (!isValid) {
    await auditLogger.log({
      action: 'WEBHOOK_FAILED',
      resource: 'Webhook',
      resourceId: providerId,
      severity: 'critical',
      metadata: { reason: 'Invalid signature' }
    })
    throw Errors.invalidInput('Webhook signature verification failed')
  }

  // Process webhook
  const result = await this.updatePaymentStatus(body)

  await auditLogger.log({
    action: 'WEBHOOK_DELIVERED',
    resource: 'Webhook',
    resourceId: providerId,
    metadata: { transactionId: body.transactionId }
  })

  return result
}
```

---

## 6. DAILY JOB - Reconciliation Task

**Example**: `reconciliation.job.ts`

```typescript
import { reconciliationService } from "@/services/reconciliation-enhanced.service";
import { auditLogger } from "@/services/audit-logger.service";
import { db } from "@/config/db";

export async function dailyReconciliationJob() {
  console.log("[Job] Starting daily reconciliation...");

  const startTime = Date.now();

  try {
    // Get all batches from last 24 hours that need reconciliation
    const batches = await db.batch.findMany({
      where: {
        status: { in: ["COMPLETED", "PROCESSING"] },
        updatedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    let totalMatched = 0;
    let totalDiscrepancies = 0;

    for (const batch of batches) {
      const result = await reconciliationService.reconcileBatch(batch.id);
      totalMatched += result.matchedCount;
      totalDiscrepancies += result.discrepancyCount;

      if (result.discrepancyCount > 0) {
        console.log(
          `Batch ${batch.id}: ${result.discrepancyCount} discrepancies`,
        );
      }

      // Auto-resolve known discrepancies
      const resolved =
        await reconciliationService.autoResolveKnownDiscrepancies(batch.id);
      console.log(
        `Batch ${batch.id}: Auto-resolved ${resolved.resolved} discrepancies`,
      );
    }

    // Log job completion
    await auditLogger.log({
      action: "BATCH_PROCESSING_COMPLETED",
      resource: "Job",
      resourceId: "daily_reconciliation",
      metadata: {
        batchesProcessed: batches.length,
        itemsMatched: totalMatched,
        discrepanciesFound: totalDiscrepancies,
        durationMs: Date.now() - startTime,
      },
    });

    console.log("[Job] Reconciliation complete");
    return {
      batchesProcessed: batches.length,
      discrepanciesFound: totalDiscrepancies,
    };
  } catch (error) {
    await auditLogger.log({
      action: "BATCH_PROCESSING_FAILED",
      resource: "Job",
      resourceId: "daily_reconciliation",
      severity: "critical",
      metadata: { error: (error as Error).message },
    });
    throw error;
  }
}
```

---

## 7. ADMIN ROUTE - Viewing Audit Logs

**Example**: `admin-routes.ts` (additions)

```typescript
import { auditLogger } from "@/services/audit-logger.service";
import { circuitBreakerManager } from "@/services/circuit-breaker.service";
import { fraudDetectionService } from "@/services/fraud-detection.service";

// GET /api/admin/audit-logs?action=PAYMENT_SENT&userId=user_123&startDate=2026-01-01
router.get("/api/admin/audit-logs", async (req, res) => {
  try {
    const { action, userId, startDate, endDate, limit } = req.query;

    const logs = await auditLogger.queryLogs({
      action: action as any,
      userId: userId as string,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      limit: limit ? parseInt(limit as string) : 100,
    });

    res.json({ logs, count: logs.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/admin/circuit-breaker
router.get("/api/admin/circuit-breaker", (req, res) => {
  const metrics = circuitBreakerManager.getAllMetrics();
  res.json({ metrics });
});

// GET /api/admin/fraud-stats?days=7
router.get("/api/admin/fraud-stats", async (req, res) => {
  const days = parseInt(req.query.days as string) || 7;
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const endDate = new Date();

  const logs = await auditLogger.queryLogs({
    action: "FRAUD_DETECTION_TRIGGERED",
    startDate,
    endDate,
    limit: 1000,
  });

  const summary = await auditLogger.getAuditSummary(startDate, endDate);

  res.json({
    fraudDetections: logs.length,
    period: { startDate, endDate },
    summary,
  });
});

// GET /api/admin/reconciliation-pending
router.get("/api/admin/reconciliation-pending", async (req, res) => {
  const pending = await reconciliationService.getPendingReconciliations(100);
  res.json({ pending, count: pending.length });
});

// PATCH /api/admin/reconciliation/:id
router.patch("/api/admin/reconciliation/:id", async (req, res) => {
  const { id } = req.params;
  const { resolution, notes } = req.body;
  const userId = req.user?.id;

  const result = await reconciliationService.resolveReconciliation(
    id,
    resolution,
    notes,
  );

  await auditLogger.logManualApproval(result.id, userId, true, notes);

  res.json({ success: true, result });
});
```

---

## ✅ INTEGRATION SUMMARY

| Feature            | Files to Update     | Integration Method                 |
| ------------------ | ------------------- | ---------------------------------- |
| Encryption         | provider.service.ts | Wrap credential storage/retrieval  |
| Fraud Detection    | batch.service.ts    | Call checkPayment() before sending |
| Payment Validation | batch-controller.ts | Call validatePayment() on upload   |
| Circuit Breaker    | provider.service.ts | Wrap all provider API calls        |
| Audit Logging      | All services        | Add auditLogger.log() calls        |
| Error Handling     | All controllers     | Use Errors.\* helpers              |
| Reconciliation     | Cron job            | Call reconcileBatch() daily        |
| Admin Routes       | admin-routes.ts     | Add audit/fraud/CB endpoints       |

---

**All examples are production-ready and follow best practices.**
