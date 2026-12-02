import prisma from "@/config/db";
import { airtelMoneyClient } from "./airtel-money-client";
import { logger } from "@/utils/logger";

export interface AirtelWebhookPayload {
  event: string;
  transaction_id: string;
  reference: string;
  status: string;
  amount: string;
  subscriber_phone: string;
  timestamp: string;
}

class WebhookService {
  /**
   * Process incoming webhook from Airtel Money
   */
  async processAirtelWebhook(payload: AirtelWebhookPayload): Promise<void> {
    try {
      logger.info("Processing Airtel webhook", {
        reference: payload.reference,
      });

      // Find the payment record
      const payment = await prisma.payment.findUnique({
        where: { reference: payload.reference },
        include: {
          batchItem: {
            include: {
              batch: true,
            },
          },
        },
      });

      if (!payment) {
        logger.warn("Payment not found for webhook", {
          reference: payload.reference,
        });
        return;
      }

      // Map Airtel status to our internal status
      const status = this.mapAirtelStatus(payload.status);

      // Update payment record
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status,
          transactionId: payload.transaction_id,
          processedAt: new Date(),
          failureReason:
            status === "FAILED" ? `Webhook status: ${payload.status}` : null,
        },
      });

      // If payment is confirmed, update batch item
      if (status === "CONFIRMED") {
        await prisma.batchItem.update({
          where: { id: payment.batchItemId },
          data: {
            status: "COMPLETED",
            processedAt: new Date(),
          },
        });

        logger.info("Payment confirmed and batch item marked complete", {
          paymentId: payment.id,
          itemId: payment.batchItemId,
        });
      } else if (status === "FAILED") {
        await prisma.batchItem.update({
          where: { id: payment.batchItemId },
          data: {
            status: "FAILED",
            error: `Webhook failure: ${payload.status}`,
            processedAt: new Date(),
          },
        });

        logger.warn("Payment failed from webhook", {
          paymentId: payment.id,
          itemId: payment.batchItemId,
        });
      }

      // Audit log the webhook processing
      await this.auditWebhookProcessing(payment.id, payload, status);
    } catch (error) {
      logger.error("Error processing webhook", { error, payload });
      throw error;
    }
  }

  /**
   * Reconcile payments with Airtel API (manual sync)
   */
  async reconcilePayments(batchId: string): Promise<{
    synced: number;
    failed: number;
    details: any[];
  }> {
    try {
      logger.info("Starting payment reconciliation", { batchId });

      const payments = await prisma.payment.findMany({
        where: {
          batchItem: {
            batchId,
          },
        },
        include: {
          batchItem: true,
        },
      });

      const results = [];
      let synced = 0;
      let failed = 0;

      for (const payment of payments) {
        try {
          if (!payment.transactionId) {
            continue; // Skip payments without transaction ID
          }

          // Check status with Airtel
          const airtelStatus = await airtelMoneyClient.getTransactionStatus(
            payment.transactionId,
          );

          const newStatus = this.mapAirtelStatus(airtelStatus.status as any);

          // Update if status changed
          if (newStatus !== payment.status) {
            await prisma.payment.update({
              where: { id: payment.id },
              data: {
                status: newStatus,
                processedAt: new Date(),
              },
            });

            synced++;
            results.push({
              paymentId: payment.id,
              reference: payment.reference,
              oldStatus: payment.status,
              newStatus,
              synced: true,
            });

            logger.info("Payment status updated from reconciliation", {
              paymentId: payment.id,
              oldStatus: payment.status,
              newStatus,
            });
          }
        } catch (error: any) {
          failed++;
          results.push({
            paymentId: payment.id,
            reference: payment.reference,
            error: error.message,
            synced: false,
          });

          logger.warn("Failed to reconcile payment", {
            paymentId: payment.id,
            error: error.message,
          });
        }
      }

      return { synced, failed, details: results };
    } catch (error) {
      logger.error("Error during reconciliation", { error, batchId });
      throw error;
    }
  }

  /**
   * Handle payment retry
   */
  async retryPayment(paymentId: string): Promise<{
    success: boolean;
    message: string;
    transactionId?: string;
  }> {
    try {
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        include: {
          batchItem: {
            include: {
              batch: true,
            },
          },
        },
      });

      if (!payment) {
        throw new Error("Payment not found");
      }

      if (payment.status !== "FAILED") {
        return {
          success: false,
          message: `Cannot retry payment with status: ${payment.status}`,
        };
      }

      const { batchItem } = payment;

      // Generate new idempotency key for retry
      const idempotencyKey = `${batchItem.batchId}-${batchItem.id}-${Date.now()}`;

      // Resend payment
      const result = await airtelMoneyClient.sendPayment({
        reference: payment.reference,
        phoneNumber: batchItem.phoneNumber,
        amount: parseFloat(batchItem.amount.toString()),
        description: `Retry - Batch: ${batchItem.batch.name}`,
        idempotencyKey,
      });

      if (result.status === "FAILED") {
        await prisma.payment.update({
          where: { id: paymentId },
          data: {
            failureReason: result.errorMessage || "Retry failed",
          },
        });

        return {
          success: false,
          message: result.errorMessage || "Retry failed",
        };
      }

      // Update payment with new transaction ID
      await prisma.payment.update({
        where: { id: paymentId },
        data: {
          transactionId: result.transactionId,
          status: "PENDING",
          sentAt: new Date(),
          failureReason: null,
        },
      });

      logger.info("Payment retry successful", {
        paymentId,
        newTransactionId: result.transactionId,
      });

      return {
        success: true,
        message: "Payment retry initiated",
        transactionId: result.transactionId,
      };
    } catch (error: any) {
      logger.error("Error retrying payment", { error, paymentId });
      throw error;
    }
  }

  /**
   * Audit log webhook processing
   */
  private async auditWebhookProcessing(
    paymentId: string,
    payload: AirtelWebhookPayload,
    status: string,
  ): Promise<void> {
    try {
      // Create audit log entry
      await prisma.auditLog.create({
        data: {
          action: "WEBHOOK_RECEIVED",
          entityType: "PAYMENT",
          entityId: paymentId,
          changes: {
            status,
            transactionId: payload.transaction_id,
            timestamp: payload.timestamp,
          },
          userAgent: "AIRTEL_WEBHOOK_SERVICE",
          ipAddress: "INTERNAL",
        },
      });
    } catch (error) {
      logger.warn("Failed to create audit log for webhook", { error });
    }
  }

  /**
   * Map Airtel status to internal status
   */
  private mapAirtelStatus(
    airtelStatus: string,
  ): "PENDING" | "CONFIRMED" | "FAILED" {
    const statusMap: {
      [key: string]: "PENDING" | "CONFIRMED" | "FAILED";
    } = {
      DP: "PENDING", // Debit In Progress
      DS: "CONFIRMED", // Debit Success
      DU: "FAILED", // Debit Unsuccessful
      RF: "FAILED", // Refunded
    };

    return statusMap[airtelStatus] || "PENDING";
  }
}

export const webhookService = new WebhookService();
