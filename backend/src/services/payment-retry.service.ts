/**
 * Payment Retry & Failure Recovery Service
 * Handles automatic retry logic, exponential backoff, and failure recovery
 */

import {
  PrismaClient,
  PaymentStatus,
  Payment,
  PaymentRetryLog,
} from "@prisma/client";
import { logger } from "../config/logger";
import { PaymentService } from "./payment.service";
import { NotificationService } from "./notification.service";

export type RetryStrategy = "exponential" | "linear" | "fixed";

export interface RetryConfig {
  maxRetries: number;
  strategy: RetryStrategy;
  initialDelayMs: number;
  maxDelayMs?: number;
  linearIncrement?: number;
}

export interface RetryResult {
  success: boolean;
  message: string;
  nextRetryAt?: Date;
  attemptNumber: number;
  paymentId: string;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  strategy: "exponential",
  initialDelayMs: 1000,
  maxDelayMs: 60000,
};

export class PaymentRetryService {
  constructor(
    private prisma: PrismaClient,
    private paymentService: PaymentService,
    private notificationService: NotificationService,
  ) {}

  /**
   * Calculate delay until next retry attempt
   * Supports exponential, linear, and fixed backoff strategies
   */
  private calculateBackoffDelay(
    attemptNumber: number,
    config: RetryConfig,
  ): number {
    const baseDelay = config.initialDelayMs;
    let delay: number;

    switch (config.strategy) {
      case "exponential":
        // exponential: 1s, 2s, 4s, 8s, 16s... (with max cap)
        delay = Math.min(
          baseDelay * Math.pow(2, attemptNumber - 1),
          config.maxDelayMs || 60000,
        );
        break;

      case "linear":
        // linear: 1s, 2s, 3s, 4s, 5s...
        const increment = config.linearIncrement || 1000;
        delay = Math.min(
          baseDelay + increment * (attemptNumber - 1),
          config.maxDelayMs || 60000,
        );
        break;

      case "fixed":
        // fixed: always same delay
        delay = baseDelay;
        break;

      default:
        delay = baseDelay;
    }

    // Add random jitter (±10%) to prevent thundering herd
    const jitter = delay * 0.1 * (Math.random() * 2 - 1);
    return Math.max(delay + jitter, 0);
  }

  /**
   * Schedule a retry for a failed payment
   * Can be triggered automatically by system or manually by user
   */
  async scheduleRetry(
    paymentId: string,
    config: RetryConfig = DEFAULT_RETRY_CONFIG,
    triggeredBy: "auto" | "manual" | "recovery" = "auto",
    reason?: string,
  ): Promise<RetryResult> {
    try {
      const payment = await this.prisma.payment.findUnique({
        where: { id: paymentId },
        include: { batch: true, batchItem: true },
      });

      if (!payment) {
        return {
          success: false,
          message: `Payment ${paymentId} not found`,
          attemptNumber: 0,
          paymentId,
        };
      }

      // Check if payment should be retried
      if (payment.status === "COMPLETED" || payment.status === "REFUNDED") {
        return {
          success: false,
          message: `Payment ${paymentId} is already ${payment.status.toLowerCase()}`,
          attemptNumber: payment.retryCount,
          paymentId,
        };
      }

      // Check retry limits
      if (payment.retryCount >= config.maxRetries) {
        logger.warn(
          `Payment ${paymentId} exceeded max retries (${config.maxRetries})`,
        );

        // Move to dead-letter queue
        await this.moveToDeadLetterQueue(
          paymentId,
          `Exceeded maximum retry attempts (${config.maxRetries})`,
        );

        return {
          success: false,
          message: `Payment ${paymentId} has exceeded maximum retry attempts`,
          attemptNumber: payment.retryCount,
          paymentId,
        };
      }

      // Calculate next retry time
      const nextAttempt = payment.retryCount + 1;
      const delayMs = this.calculateBackoffDelay(nextAttempt, config);
      const nextRetryAt = new Date(Date.now() + delayMs);

      // Update payment with retry schedule
      const updated = await this.prisma.payment.update({
        where: { id: paymentId },
        data: {
          retryCount: { increment: 1 },
          nextRetryAt,
          lastRetryAt: new Date(),
          retryReason: reason || `Automatic retry attempt ${nextAttempt}`,
          retryStrategy: config.strategy,
          backoffDelayMs: config.initialDelayMs,
          status: "PENDING", // Reset to pending for retry
        },
      });

      logger.info(`Scheduled retry for payment ${paymentId}`, {
        nextRetryAt,
        attemptNumber: nextAttempt,
        delayMs,
        strategy: config.strategy,
        triggeredBy,
      });

      // Send notification
      if (triggeredBy === "manual") {
        await this.notificationService
          .sendNotification({
            type: "payment_retry_scheduled",
            organizationId: payment.batch.organizationId,
            data: {
              paymentId,
              attemptNumber: nextAttempt,
              nextRetryAt: nextRetryAt.toISOString(),
            },
          })
          .catch((err) => logger.error("Failed to send notification", err));
      }

      return {
        success: true,
        message: `Retry scheduled for ${nextRetryAt.toISOString()}`,
        nextRetryAt,
        attemptNumber: nextAttempt,
        paymentId,
      };
    } catch (error) {
      logger.error(`Failed to schedule retry for payment ${paymentId}`, error);
      return {
        success: false,
        message: `Failed to schedule retry: ${error instanceof Error ? error.message : "Unknown error"}`,
        attemptNumber: 0,
        paymentId,
      };
    }
  }

  /**
   * Execute a scheduled retry attempt
   * Should be called by a background worker/cron job
   */
  async executeRetry(paymentId: string): Promise<RetryResult> {
    try {
      const payment = await this.prisma.payment.findUnique({
        where: { id: paymentId },
        include: { batch: true, batchItem: true, provider: true },
      });

      if (!payment || !payment.nextRetryAt) {
        return {
          success: false,
          message: `Payment ${paymentId} not ready for retry`,
          attemptNumber: payment?.retryCount || 0,
          paymentId,
        };
      }

      // Check if it's time to retry
      if (payment.nextRetryAt > new Date()) {
        return {
          success: false,
          message: `Payment ${paymentId} not yet ready for retry`,
          attemptNumber: payment.retryCount,
          paymentId,
        };
      }

      logger.info(`Executing retry for payment ${paymentId}`, {
        attemptNumber: payment.retryCount,
      });

      // Create retry log entry
      const retryLog = await this.prisma.paymentRetryLog.create({
        data: {
          paymentId,
          attemptNumber: payment.retryCount,
          retryStrategy: payment.retryStrategy,
          delayMs: 0, // Will be updated after attempt
          triggeredBy: "auto",
          providerId: payment.providerId || undefined,
          provider: payment.provider?.name || null,
          phoneNumber: payment.phoneNumber,
          amount: payment.amount,
          startedAt: new Date(),
        },
      });

      // Attempt to retry the payment
      const retryResult = await this.paymentService
        .processPayment(paymentId)
        .catch(async (error) => {
          // Log the failure
          await this.prisma.paymentRetryLog.update({
            where: { id: retryLog.id },
            data: {
              success: false,
              errorCode: "RETRY_FAILED",
              errorMessage:
                error instanceof Error ? error.message : "Unknown error",
              completedAt: new Date(),
            },
          });

          throw error;
        });

      // Update retry log with success
      await this.prisma.paymentRetryLog.update({
        where: { id: retryLog.id },
        data: {
          success: true,
          completedAt: new Date(),
        },
      });

      // Clear next retry time
      await this.prisma.payment.update({
        where: { id: paymentId },
        data: {
          nextRetryAt: null,
        },
      });

      logger.info(`Retry successful for payment ${paymentId}`);

      return {
        success: true,
        message: `Payment ${paymentId} processed successfully on retry`,
        attemptNumber: payment.retryCount,
        paymentId,
      };
    } catch (error) {
      logger.error(`Retry execution failed for payment ${paymentId}`, error);

      // Schedule next retry
      await this.scheduleRetry(
        paymentId,
        DEFAULT_RETRY_CONFIG,
        "auto",
        `Retry attempt failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );

      return {
        success: false,
        message: `Retry execution failed, scheduling next attempt`,
        attemptNumber: 0,
        paymentId,
      };
    }
  }

  /**
   * Get retry history for a payment
   */
  async getRetryHistory(paymentId: string): Promise<PaymentRetryLog[]> {
    return this.prisma.paymentRetryLog.findMany({
      where: { paymentId },
      orderBy: { attemptNumber: "asc" },
    });
  }

  /**
   * Move a payment to dead-letter queue after max retries
   * Dead-lettered payments require manual intervention
   */
  async moveToDeadLetterQueue(
    paymentId: string,
    reason: string,
  ): Promise<void> {
    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        isDeadLettered: true,
        deadLetteredAt: new Date(),
        deadLetterReason: reason,
        status: "FAILED",
      },
    });

    logger.warn(`Payment ${paymentId} moved to dead-letter queue`, { reason });

    // TODO: Send alert to admins
  }

  /**
   * Try recovery with fallback provider
   * If primary provider fails, try an alternative provider
   */
  async attemptRecoveryWithFallback(
    paymentId: string,
    fallbackProviderId: string,
  ): Promise<RetryResult> {
    try {
      const payment = await this.prisma.payment.findUnique({
        where: { id: paymentId },
      });

      if (!payment) {
        return {
          success: false,
          message: `Payment ${paymentId} not found`,
          attemptNumber: 0,
          paymentId,
        };
      }

      // Update payment to use fallback provider
      await this.prisma.payment.update({
        where: { id: paymentId },
        data: {
          providerId: fallbackProviderId,
          fallbackProvider: fallbackProviderId,
          recoveryAttempt: true,
        },
      });

      // Schedule retry with recovery flag
      return this.scheduleRetry(
        paymentId,
        DEFAULT_RETRY_CONFIG,
        "recovery",
        `Recovery attempt with fallback provider`,
      );
    } catch (error) {
      logger.error(`Recovery attempt failed for payment ${paymentId}`, error);
      return {
        success: false,
        message: `Recovery attempt failed`,
        attemptNumber: 0,
        paymentId,
      };
    }
  }

  /**
   * Get all payments pending retry
   * Used by background worker to find next batch of retries
   */
  async getPendingRetries(limit: number = 100): Promise<Payment[]> {
    const now = new Date();

    return this.prisma.payment.findMany({
      where: {
        nextRetryAt: {
          lte: now,
        },
        isDeadLettered: false,
        status: { in: ["PENDING", "FAILED"] },
      },
      orderBy: { nextRetryAt: "asc" },
      take: limit,
    });
  }

  /**
   * Get dead-lettered payments for manual review
   */
  async getDeadLetteredPayments(organizationId?: string): Promise<Payment[]> {
    return this.prisma.payment.findMany({
      where: {
        isDeadLettered: true,
        ...(organizationId && {
          batch: { organizationId },
        }),
      },
      include: {
        batch: true,
        retryHistory: {
          orderBy: { attemptNumber: "desc" },
          take: 5,
        },
      },
      orderBy: { deadLetteredAt: "desc" },
    });
  }

  /**
   * Manually retry a dead-lettered payment
   * Only after root cause has been addressed
   */
  async retryDeadLetteredPayment(
    paymentId: string,
    reason: string,
  ): Promise<RetryResult> {
    try {
      // Remove from dead-letter queue
      await this.prisma.payment.update({
        where: { id: paymentId },
        data: {
          isDeadLettered: false,
          deadLetteredAt: null,
          deadLetterReason: null,
          retryCount: 0, // Reset counter for manual retry
        },
      });

      logger.info(`Recovered payment ${paymentId} from dead-letter queue`, {
        reason,
      });

      // Schedule first retry
      return this.scheduleRetry(
        paymentId,
        DEFAULT_RETRY_CONFIG,
        "manual",
        `Manual recovery: ${reason}`,
      );
    } catch (error) {
      logger.error(`Failed to recover payment ${paymentId}`, error);
      return {
        success: false,
        message: `Failed to recover payment`,
        attemptNumber: 0,
        paymentId,
      };
    }
  }

  /**
   * Get retry statistics for monitoring/analytics
   */
  async getRetryStats(organizationId?: string): Promise<{
    totalPayments: number;
    pendingRetries: number;
    deadLettered: number;
    successRate: number;
  }> {
    const [total, pending, dead, logs] = await Promise.all([
      this.prisma.payment.count({
        where: organizationId ? { batch: { organizationId } } : {},
      }),
      this.prisma.payment.count({
        where: {
          nextRetryAt: { not: null },
          ...(organizationId && { batch: { organizationId } }),
        },
      }),
      this.prisma.payment.count({
        where: {
          isDeadLettered: true,
          ...(organizationId && { batch: { organizationId } }),
        },
      }),
      this.prisma.paymentRetryLog.groupBy({
        by: ["success"],
        _count: true,
      }),
    ]);

    const successCount = logs.find((l) => l.success)?._count || 0;
    const totalRetries = logs.reduce((sum, l) => sum + l._count, 0);
    const successRate =
      totalRetries > 0 ? (successCount / totalRetries) * 100 : 0;

    return {
      totalPayments: total,
      pendingRetries: pending,
      deadLettered: dead,
      successRate: parseFloat(successRate.toFixed(2)),
    };
  }
}

export default PaymentRetryService;
