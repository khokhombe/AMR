import db from "@/config/db";
import { airtelGatewayService } from "@/services/airtel-gateway-service";

/**
 * Payment retry configuration
 */
const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelayMs: 5000, // 5 seconds
  maxDelayMs: 60000, // 1 minute
  backoffMultiplier: 2,
};

export interface RetryablePayment {
  paymentId: string;
  batchItemId: string;
  phoneNumber: string;
  amount: number;
  retryCount: number;
  lastError?: string;
}

/**
 * Service for managing payment retries with exponential backoff
 */
export const paymentRetryService = {
  /**
   * Schedule a payment for retry
   */
  async scheduleRetry(paymentId: string, delayMs: number) {
    return new Promise((resolve) => {
      setTimeout(() => {
        this.retryPayment(paymentId).then(resolve).catch(resolve);
      }, delayMs);
    });
  },

  /**
   * Retry a failed payment
   */
  async retryPayment(paymentId: string) {
    try {
      const payment = await db.payment.findUnique({
        where: { id: paymentId },
        include: { batchItem: true },
      });

      if (!payment) {
        throw new Error(`Payment not found: ${paymentId}`);
      }

      // Check if we've exceeded max retries
      if (payment.errorCode === "MAX_RETRIES_EXCEEDED") {
        console.log(`Payment ${paymentId} has exceeded max retries`);
        return;
      }

      // Get current retry count from metadata
      let retryCount = 0;
      if (
        payment.gatewayResponse &&
        typeof payment.gatewayResponse === "object"
      ) {
        retryCount = (payment.gatewayResponse as any).retryCount || 0;
      }

      if (retryCount >= RETRY_CONFIG.maxRetries) {
        // Mark as failed permanently
        await db.payment.update({
          where: { id: paymentId },
          data: {
            status: "FAILED",
            errorCode: "MAX_RETRIES_EXCEEDED",
            errorMessage: `Payment failed after ${RETRY_CONFIG.maxRetries} retries`,
          },
        });
        return;
      }

      // Attempt to send payment again
      const result = await airtelGatewayService.sendPayment({
        phoneNumber: payment.phoneNumber,
        amount: payment.amount.toNumber(),
        reference: payment.batchItem.reference,
      });

      if (result.success) {
        await db.payment.update({
          where: { id: paymentId },
          data: {
            status: "SENT",
            transactionId: result.transactionId,
            sentAt: new Date(),
            errorCode: null,
            errorMessage: null,
            gatewayResponse: {
              status: result.status,
              message: result.message,
            } as any,
          },
        });
      } else {
        // Schedule next retry with exponential backoff
        const nextRetryCount = retryCount + 1;
        const delayMs = Math.min(
          RETRY_CONFIG.initialDelayMs *
            Math.pow(RETRY_CONFIG.backoffMultiplier, nextRetryCount),
          RETRY_CONFIG.maxDelayMs,
        );

        await db.payment.update({
          where: { id: paymentId },
          data: {
            errorCode: result.status,
            errorMessage: result.message || "Payment failed",
            gatewayResponse: {
              status: result.status,
              message: result.message,
              retryCount: nextRetryCount,
              nextRetryAt: new Date(Date.now() + delayMs).toISOString(),
            } as any,
          },
        });

        // Schedule the next retry
        this.scheduleRetry(paymentId, delayMs);
      }
    } catch (error) {
      console.error(`Failed to retry payment ${paymentId}:`, error);
    }
  },

  /**
   * Get all payments eligible for retry
   */
  async getRetryablePayments(): Promise<RetryablePayment[]> {
    const failedPayments = await db.payment.findMany({
      where: {
        status: "FAILED",
        errorCode: { not: "MAX_RETRIES_EXCEEDED" },
      },
      include: { batchItem: true },
    });

    return failedPayments.map((payment: any) => ({
      paymentId: payment.id,
      batchItemId: payment.batchItemId,
      phoneNumber: payment.phoneNumber,
      amount: payment.amount.toNumber(),
      retryCount: (payment.gatewayResponse as any)?.retryCount || 0,
      lastError: payment.errorMessage,
    }));
  },

  /**
   * Process all pending retries (call periodically via cron job)
   */
  async processScheduledRetries() {
    const retryablePayments = await this.getRetryablePayments();

    for (const payment of retryablePayments) {
      const nextRetryAt = (
        await db.payment.findUnique({
          where: { id: payment.paymentId },
        })
      )?.gatewayResponse as any;

      if (nextRetryAt?.nextRetryAt) {
        const retryTime = new Date(nextRetryAt.nextRetryAt);
        const now = new Date();

        if (retryTime <= now) {
          await this.retryPayment(payment.paymentId);
        }
      }
    }
  },

  /**
   * Batch retry all failed payments in a batch
   */
  async retryFailedBatch(batchId: string) {
    const failedPayments = await db.payment.findMany({
      where: {
        batchId,
        status: "FAILED",
      },
    });

    const results = [];
    for (const payment of failedPayments) {
      const result = await this.retryPayment(payment.id);
      results.push(result);
    }

    return {
      total: failedPayments.length,
      retried: results.length,
    };
  },
};
