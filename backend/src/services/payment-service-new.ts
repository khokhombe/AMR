/**
 * Payment Service (Refactored for Provider-Agnostic Architecture)
 * Uses provider registry to work with any payment provider
 * Normalizes provider-specific data for reconciliation and reporting
 */

import prisma from "@/config/db";
import { providerRegistry } from "@/services/provider-registry.service";
import {
  NormalizedPaymentRequest,
  PaymentStatus,
} from "@/types/provider.types";
import { AppError } from "@/utils/errors";
import { Decimal } from "@prisma/client/runtime/library";
import { logger } from "@/utils/logger";

export class PaymentService {
  /**
   * Process a batch of payments
   * Gets provider from batch record and uses it for payments
   */
  async processBatch(batchId: string): Promise<{
    processed: number;
    failed: number;
  }> {
    // Get batch
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: { items: true },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    if (batch.status !== "UPLOADED") {
      throw new AppError(400, "Batch must be in UPLOADED status to process");
    }

    // Get provider for this batch
    if (!batch.providerId) {
      throw new AppError(400, "Batch does not have a provider assigned");
    }

    let provider;
    try {
      provider = providerRegistry.getProvider(batch.providerId);
    } catch (error) {
      throw new AppError(503, `Provider ${batch.providerId} not available`);
    }

    const providerConfig = providerRegistry.getConfig(batch.providerId);

    // Update batch status
    await prisma.batch.update({
      where: { id: batchId },
      data: { status: "PROCESSING" },
    });

    let successCount = 0;
    let failureCount = 0;
    const totalAmount = batch.items.reduce(
      (sum: number, item) => sum + Number(item.amount),
      0,
    );

    try {
      // Convert batch items to normalized payment requests
      const paymentRequests: NormalizedPaymentRequest[] = batch.items.map(
        (item) => ({
          batchId,
          paymentId: item.id,
          phoneNumber: item.phoneNumber,
          amount: Number(item.amount),
          currency: "MWK", // Default; can be extended per provider
          reference: item.reference || `${batchId}-${item.id}`,
        }),
      );

      // Initiate bulk payout with provider
      const paymentResponses = await provider.initiateBulkPayout(
        paymentRequests,
        providerConfig,
      );

      // Process responses and create payment records
      for (let i = 0; i < paymentResponses.length; i++) {
        const response = paymentResponses[i];
        const item = batch.items[i];

        try {
          // Determine initial status based on provider response
          const mappedStatus = this.mapProviderStatusToPaymentStatus(
            response.status,
          );

          // Create payment record
          const payment = await prisma.payment.create({
            data: {
              batchId,
              batchItemId: item.id,
              phoneNumber: item.phoneNumber,
              amount: new Decimal(Number(item.amount)),
              transactionId: response.transactionId,
              providerId: batch.providerId,
              status: mappedStatus as any,
              sentAt: new Date(),
              providerResponse: (response.providerResponse as any) || undefined,
              errorMessage: response.errorMessage,
              errorCode: response.errorCode,
            },
          });

          // Update batch item status
          await prisma.batchItem.update({
            where: { id: item.id },
            data: {
              status:
                mappedStatus === PaymentStatus.SUCCESS ? "SENT" : "FAILED",
              errorMessage: response.errorMessage,
            },
          });

          if (mappedStatus === PaymentStatus.SUCCESS) {
            successCount++;
          } else {
            failureCount++;
          }

          logger.info(
            `Processed payment ${item.id} for batch ${batchId}: ${mappedStatus}`,
          );
        } catch (error) {
          failureCount++;
          logger.error(
            `Failed to create payment record for item ${item.id}:`,
            error,
          );

          // Update batch item with error
          await prisma.batchItem.update({
            where: { id: item.id },
            data: {
              status: "FAILED",
              errorMessage:
                error instanceof Error ? error.message : "Unknown error",
            },
          });
        }
      }

      // Calculate processed amount
      const processedAmount = batch.items
        .slice(0, successCount)
        .reduce((sum: number, item) => sum + Number(item.amount), 0);

      // Update batch with final status
      await prisma.batch.update({
        where: { id: batchId },
        data: {
          status: successCount > 0 ? "COMPLETED" : "FAILED",
          successCount,
          failureCount,
          totalAmount: new Decimal(totalAmount),
          processedAmount: new Decimal(processedAmount),
          completedAt: new Date(),
        },
      });

      return { processed: successCount, failed: failureCount };
    } catch (error) {
      // On provider error, mark batch as failed
      await prisma.batch.update({
        where: { id: batchId },
        data: {
          status: "FAILED",
          errorMessage:
            error instanceof Error ? error.message : "Provider error",
          failureCount: batch.items.length,
        },
      });

      if (error instanceof Error) {
        throw new AppError(500, `Provider error: ${error.message}`);
      }

      throw error;
    }
  }

  /**
   * Process a single payment item
   */
  async processPaymentItem(batchItemId: string): Promise<any> {
    // Get batch item
    const item = await prisma.batchItem.findUnique({
      where: { id: batchItemId },
      include: { batch: { include: { provider: true } } },
    });
    if (!item) {
      throw new AppError(404, "Batch item not found");
    }

    if (item.status !== "PENDING") {
      throw new AppError(400, "Item is not in PENDING status");
    }

    // Get provider
    if (!item.batch.providerId) {
      throw new AppError(400, "Batch has no provider");
    }

    const provider = providerRegistry.getProvider(item.batch.providerId);
    const providerConfig = providerRegistry.getConfig(item.batch.providerId);

    try {
      // Create normalized payment request
      const paymentRequest: NormalizedPaymentRequest = {
        batchId: item.batchId,
        paymentId: item.id,
        phoneNumber: item.phoneNumber,
        amount: Number(item.amount),
        currency: "MWK",
        reference: item.reference || `${item.batchId}-${item.id}`,
      };

      // Initiate payment with provider
      const response = await provider.initiatePayment(
        paymentRequest,
        providerConfig,
      );

      const mappedStatus = this.mapProviderStatusToPaymentStatus(
        response.status,
      );

      // Create payment record
      const payment = await prisma.payment.create({
        data: {
          batchId: item.batchId,
          batchItemId: batchItemId,
          phoneNumber: item.phoneNumber,
          amount: new Decimal(Number(item.amount)),
          transactionId: response.transactionId,
          providerId: item.batch.providerId,
          status: mappedStatus as any,
          sentAt: new Date(),
          providerResponse: (response.providerResponse as any) || undefined,
          errorMessage: response.errorMessage,
          errorCode: response.errorCode,
        },
      });

      // Update batch item status
      await prisma.batchItem.update({
        where: { id: batchItemId },
        data: {
          status: mappedStatus === PaymentStatus.SUCCESS ? "SENT" : "FAILED",
          errorMessage: response.errorMessage,
        },
      });

      return payment;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      // Record error
      await prisma.batchItem.update({
        where: { id: batchItemId },
        data: {
          status: "FAILED",
          errorMessage,
        },
      });

      throw error;
    }
  }

  /**
   * Refresh payment status from provider
   * Called during reconciliation
   */
  async refreshPaymentStatus(paymentId: string): Promise<any> {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });
    if (!payment) {
      throw new AppError(404, "Payment not found");
    }

    // Get provider
    const provider = providerRegistry.getProvider(payment.providerId!);
    const providerConfig = providerRegistry.getConfig(payment.providerId!);

    try {
      // Refresh status from provider
      const responses = await provider.refreshStatus(
        payment.transactionId ? [payment.transactionId] : [],
        providerConfig,
      );

      if (responses.length === 0) {
        throw new AppError(500, "No response from provider");
      }

      const response = responses[0];
      const mappedStatus = this.mapProviderStatusToPaymentStatus(
        response.status,
      );

      // Update payment record
      const updated = await prisma.payment.update({
        where: { id: paymentId },
        data: {
          status: mappedStatus as any,
          providerResponse: (response.providerResponse as any) || undefined,
          errorMessage: response.errorMessage,
          errorCode: response.errorCode,
          lastStatusCheckAt: new Date(),
        },
      });

      return updated;
    } catch (error) {
      if (error instanceof Error) {
        logger.error(
          `Provider error refreshing payment ${paymentId}:`,
          error.message,
        );
        // Don't throw, let reconciliation continue
        return payment;
      }

      throw error;
    }
  }

  /**
   * Confirm payment (mark as received/confirmed)
   */
  async confirmPayment(paymentId: string): Promise<any> {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment) {
      throw new AppError(404, "Payment not found");
    }

    // Update payment status
    const updated = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: "CONFIRMED" as any,
        confirmedAt: new Date(),
      },
    });

    // Update batch item status
    await prisma.batchItem.update({
      where: { id: payment.batchItemId },
      data: { status: "CONFIRMED" as any },
    });

    return updated;
  }

  /**
   * Get payment by ID
   */
  async getPayment(paymentId: string): Promise<any> {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment) {
      throw new AppError(404, "Payment not found");
    }

    return payment;
  }

  /**
   * Get payments for batch
   */
  async getBatchPayments(
    batchId: string,
    page: number = 1,
    limit: number = 50,
  ): Promise<any> {
    const total = await prisma.payment.count({
      where: { batchId },
    });

    const skip = (page - 1) * limit;

    const payments = await prisma.payment.findMany({
      where: { batchId },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    });

    return {
      payments,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Map provider status to normalized payment status
   * Core app uses normalized statuses regardless of provider
   */
  private mapProviderStatusToPaymentStatus(providerStatus: any): PaymentStatus {
    if (!providerStatus) return PaymentStatus.UNKNOWN;

    const statusMap: Record<string, PaymentStatus> = {
      PENDING: PaymentStatus.PENDING,
      PROCESSING: PaymentStatus.PROCESSING,
      SENT: PaymentStatus.SUCCESS,
      SUCCESS: PaymentStatus.SUCCESS,
      CONFIRMED: PaymentStatus.SUCCESS,
      FAILED: PaymentStatus.FAILED,
      REJECTED: PaymentStatus.REJECTED,
      CANCELLED: PaymentStatus.CANCELLED,
    };

    return (
      statusMap[providerStatus.toString().toUpperCase()] ||
      PaymentStatus.UNKNOWN
    );
  }
}

export const paymentService = new PaymentService();
