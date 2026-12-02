import prisma from "@/config/db";
import { airtelGatewayService } from "@/services/airtel-gateway-service";
import { circuitBreakerManager } from "@/services/circuit-breaker.service";
import { fraudDetectionService } from "@/services/fraud-detection.service";
import { paymentValidationService } from "@/services/payment-validation.service";
import { auditLogger } from "@/services/audit-logger.service";
import { reconciliationService } from "@/services/reconciliation-enhanced.service";
import { SMSGatewayService } from "@/services/sms/sms-gateway.service";
import { config } from "@/config";
import { Errors } from "@/utils/error-handler";
import { AppError } from "@/utils/errors";
import { Decimal } from "@prisma/client/runtime/library";
import crypto from "crypto";

export class PaymentService {
  private smsGateway: SMSGatewayService;

  constructor() {
    this.smsGateway = new SMSGatewayService();
  }

  /**
   * Process a batch of payments
   * SECURITY: User must own the batch (same org) to process
   */
  async processBatch(
    batchId: string,
    organizationId: string,
  ): Promise<{ processed: number; failed: number; total: number; status: string }> {
    // Get batch
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: { items: true },
    });

    if (!batch) {
      throw Errors.batchNotFound(batchId);
    }

    // SECURITY: Verify org isolation
    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    if (batch.status !== "APPROVED") {
      throw Errors.validationFailed(
        "status",
        "Batch must be in APPROVED status to process. Submit for approval first.",
      );
    }

    // Check if batch has items
    if (!batch.items || batch.items.length === 0) {
      throw Errors.validationFailed(
        "items",
        "Batch has no items to process. Please upload a CSV with valid payment records.",
      );
    }

    // Update batch status
    await prisma.batch.update({
      where: { id: batchId },
      data: { status: "PROCESSING" },
    });

    let successCount = 0;
    let failureCount = 0;

    // Process each item
    for (const item of batch.items) {
      try {
        await this.processPaymentItem(item.id);
        successCount++;
      } catch (error) {
        failureCount++;
        console.error(`Failed to process item ${item.id}:`, error);
      }
    }

    // Update batch status and counts
    const totalCount = successCount + failureCount;
    let finalStatus: string;
    if (failureCount === 0) {
      finalStatus = "COMPLETED";
    } else if (successCount === 0) {
      finalStatus = "FAILED";
    } else {
      finalStatus = "PARTIAL";
    }

    await prisma.batch.update({
      where: { id: batchId },
      data: {
        status: finalStatus as any,
        successCount,
        failureCount,
        processedAt: new Date(),
      },
    });

    return {
      processed: successCount,
      failed: failureCount,
      total: totalCount,
      status: finalStatus,
    };
  }

  /**
   * Process a single payment item
   * Includes validation, fraud detection, and circuit breaker
   */
  async processPaymentItem(batchItemId: string): Promise<any> {
    // Get batch item
    const item = await prisma.batchItem.findUnique({
      where: { id: batchItemId },
      include: { batch: true },
    });

    if (!item) {
      throw Errors.paymentNotFound(batchItemId);
    }

    if (item.status !== "PENDING") {
      throw Errors.validationFailed("status", "Item is not in PENDING status");
    }

    try {
      // Step 1: Generate idempotency key
      const idempotencyKey = `${item.batchId}-${item.id}-${Date.now()}`;

      // Step 2: Validate payment (minimal validation for processing - items already validated during upload)
      // Only validate amount and phone - reference validation already done during upload
      const amountError = paymentValidationService.validateAmount(
        Number(item.amount),
      );
      if (amountError) {
        await prisma.batchItem.update({
          where: { id: batchItemId },
          data: {
            status: "FAILED",
            errorMessage: JSON.stringify(amountError),
          },
        });
        throw new AppError(400, amountError.message);
      }

      const phoneError = paymentValidationService.validatePhoneNumber(
        item.phoneNumber,
      );
      if (phoneError) {
        await prisma.batchItem.update({
          where: { id: batchItemId },
          data: {
            status: "FAILED",
            errorMessage: JSON.stringify(phoneError),
          },
        });
        throw new AppError(400, phoneError.message);
      }

      // Step 3: Check fraud score (step numbering adjusted after idempotency key generation)
      const fraudCheck = await fraudDetectionService.checkPayment(
        item.phoneNumber,
        Number(item.amount), // Convert Decimal to number
        item.batchId,
      );

      if (fraudCheck.riskScore > 75) {
        await prisma.batchItem.update({
          where: { id: batchItemId },
          data: {
            status: "FAILED",
            errorMessage: "Payment blocked due to fraud detection",
          },
        });

        await auditLogger.logFraudDetectionTriggered(
          batchItemId,
          fraudCheck.riskScore,
          fraudCheck.reasons,
        );

        throw Errors.fraudDetected(fraudCheck.riskScore, fraudCheck.reasons);
      }

      if (fraudCheck.riskScore > 40) {
        // Flag for manual review
        await auditLogger.logFraudDetectionTriggered(
          batchItemId,
          fraudCheck.riskScore,
          fraudCheck.reasons,
        );
      }

      // Step 3: Check circuit breaker
      const providerId = item.batch?.providerId || "default";
      if (!circuitBreakerManager.canRequest(providerId)) {
        await prisma.batchItem.update({
          where: { id: batchItemId },
          data: {
            status: "PENDING", // Keep as pending, will retry
            errorMessage: "Provider temporarily unavailable (circuit open)",
          },
        });
        throw Errors.providerUnavailable("Provider circuit breaker is open");
      }

      // Step 4: Send payment (with SMS fallback)
      let paymentResult: any;
      let usedSMS = false;

      try {
        // Try API first
        paymentResult = await airtelGatewayService.sendPayment({
          phoneNumber: item.phoneNumber,
          amount: Number(item.amount),
          reference: item.reference || "",
        });

        // Record success with circuit breaker
        circuitBreakerManager.recordSuccess(providerId);
      } catch (apiError: any) {
        // API failed, try SMS fallback if enabled
        if (config.useSMSFallback) {
          console.log(
            `[Payment] API failed for ${item.phoneNumber}, trying SMS fallback`,
          );

          const smsResult = await this.smsGateway.sendSMS({
            toNumber: item.phoneNumber,
            message: `Payment of K${Number(item.amount).toLocaleString()} is being processed. Ref: ${item.reference}. You will receive confirmation shortly.`,
          });

          if (smsResult.success) {
            usedSMS = true;
            paymentResult = {
              transactionId: item.reference,
              id: smsResult.messageId,
              method: "SMS_FALLBACK",
              smsLogId: null, // Will be linked when SMS confirmation arrives
            };
            console.log(
              `[Payment] SMS sent successfully: ${smsResult.messageId}`,
            );
          } else {
            // Both API and SMS failed
            circuitBreakerManager.recordFailure(providerId);
            throw apiError; // Throw original API error
          }
        } else {
          // SMS fallback disabled, record failure and throw
          circuitBreakerManager.recordFailure(providerId);
          throw apiError;
        }
      }

      // Step 5: Create Payment record
      // SECURITY: Set organizationId from batch for multi-tenancy isolation
      const payment = await prisma.payment.create({
        data: {
          batchId: item.batchId,
          batchItemId,
          organizationId: item.batch?.organizationId || "default-org",
          phoneNumber: item.phoneNumber,
          amount: new Decimal(Number(item.amount)),
          transactionId: paymentResult.transactionId || paymentResult.id,
          providerId: null, // Provider not yet set up in test environment
          status: "SENT",
          sentAt: new Date(),
          providerResponse: paymentResult as any,
        },
      });

      // Step 6: Create audit log
      await auditLogger.logPaymentSent(
        batchItemId,
        item.batchId,
        item.phoneNumber,
        Number(item.amount), // Convert Decimal to number
      );

      // Step 7: Update item
      await prisma.batchItem.update({
        where: { id: batchItemId },
        data: {
          status: "SENT",
        },
      });

      // Step 8: Queue for reconciliation
      await reconciliationService.reconcilePayment(payment.id);

      return paymentResult;
    } catch (error) {
      // Only record circuit breaker failure for provider/API errors,
      // not for validation or fraud detection errors
      const isProviderError =
        error instanceof Error &&
        !error.message.includes("fraud") &&
        !error.message.includes("validation") &&
        !error.message.includes("blocked") &&
        !error.message.includes("not in PENDING");

      if (isProviderError) {
        const providerId = item.batch?.providerId || "default";
        circuitBreakerManager.recordFailure(providerId);
      }

      throw error;
    }
  }

  /**
   * Confirm payment (mark as received/confirmed)
   * SECURITY: User must own the payment's batch (same org) to confirm
   */
  async confirmPayment(paymentId: string, organizationId: string): Promise<any> {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { batch: true },
    });

    if (!payment) {
      throw Errors.paymentNotFound(paymentId);
    }

    // SECURITY: Verify org isolation
    if (payment.batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this payment");
    }

    // Update payment status
    const updated = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: "CONFIRMED",
        confirmedAt: new Date(),
      },
    });

    // Update batch item status
    await prisma.batchItem.update({
      where: { id: payment.batchItemId },
      data: { status: "CONFIRMED" },
    });

    return updated;
  }

  /**
   * Get payment by ID with SMS logs
   * SECURITY: User must own the payment's batch (same org) to view
   */
  async getPayment(paymentId: string, organizationId: string): Promise<any> {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        smsLogs: {
          orderBy: { createdAt: "desc" },
        },
        batch: true,
      },
    });

    if (!payment) {
      throw Errors.paymentNotFound(paymentId);
    }

    // SECURITY: Verify org isolation
    if (payment.batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this payment");
    }

    return payment;
  }

  /**
   * Get payments for batch with SMS logs
   * SECURITY: User must own the batch (same org) to view payments
   */
  async getBatchPayments(
    batchId: string,
    organizationId: string,
    page: number = 1,
    limit: number = 50,
  ): Promise<any> {
    // SECURITY: Verify batch belongs to user's org
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      select: { organizationId: true },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    const total = await prisma.payment.count({
      where: { batchId },
    });

    const skip = (page - 1) * limit;

    const payments = await prisma.payment.findMany({
      where: { batchId },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        smsLogs: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    return {
      payments,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Retry SMS for a failed payment
   * SECURITY: User must own the payment's batch (same org) to retry
   */
  async retrySMS(paymentId: string, organizationId: string): Promise<any> {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { batch: true },
    });

    if (!payment) {
      throw Errors.paymentNotFound(paymentId);
    }

    // SECURITY: Verify org isolation
    if (payment.batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this payment");
    }

    try {
      const result = await this.smsGateway.sendSMS({
        toNumber: payment.phoneNumber,
        message: `Payment of K${Number(payment.amount).toLocaleString()} is being processed. Ref: ${payment.transactionId}. You will receive confirmation shortly.`,
      });

      // Log the retry SMS
      if (result.success) {
        await prisma.sMSLog.create({
          data: {
            direction: "OUTGOING",
            provider: "AIRTEL",
            toNumber: payment.phoneNumber,
            message: `Payment of K${Number(payment.amount).toLocaleString()} is being processed. Ref: ${payment.transactionId}. You will receive confirmation shortly.`,
            messageId: result.messageId,
            status: "SENT",
            paymentId,
          },
        });
      }

      return { success: true, messageId: result.messageId };
    } catch (error) {
      throw new AppError(500, "Failed to retry SMS");
    }
  }
}

export const paymentService = new PaymentService();
