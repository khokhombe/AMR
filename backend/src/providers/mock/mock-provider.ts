/**
 * Mock Payment Provider
 * Used for testing and development
 * Simulates payment provider behavior without making real API calls
 */

import {
  IPaymentProvider,
  ProviderConfig,
  ProviderType,
  NormalizedPaymentRequest,
  NormalizedPaymentResponse,
  PaymentStatus,
  ProviderWebhookEventType,
} from "@/types/provider.types";
import { logger } from "@/utils/logger";

export class MockProvider implements IPaymentProvider {
  type = ProviderType.AIRTEL_MONEY;
  name = "Mock Provider";
  version = "1.0.0";

  /**
   * Initialize Mock provider
   * Accepts any configuration without validation
   */
  async initialize(config: ProviderConfig): Promise<void> {
    logger.info(`[Mock Provider] Initialized: ${config.name}`);
  }

  /**
   * Validate credentials
   * Always returns true for mock provider
   */
  async validateCredentials(config: ProviderConfig): Promise<boolean> {
    logger.info(`[Mock Provider] Validating credentials for ${config.name}`);
    // Simulate slight delay
    await new Promise((resolve) => setTimeout(resolve, 100));
    return true;
  }

  /**
   * Process bulk payments
   */
  async initiateBulkPayout(
    payments: NormalizedPaymentRequest[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]> {
    logger.info(
      `[Mock Provider] Processing bulk payout: ${payments.length} payments`,
    );

    await new Promise((resolve) => setTimeout(resolve, 200));

    return payments.map((payment, index) => ({
      paymentId: `payment-${index}`,
      transactionId: `MOCK-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      status: PaymentStatus.PENDING,
      amount: payment.amount,
      currency: payment.currency || "MWK",
      reference: payment.reference || `ref-${index}`,
      phoneNumber: payment.phoneNumber,
      timestamp: new Date(),
      providerResponse: {
        mock: true,
        processedAt: new Date().toISOString(),
      },
    }));
  }

  /**
   * Process single payment
   */
  async initiatePayment(
    request: NormalizedPaymentRequest,
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse> {
    logger.info(`[Mock Provider] Processing payment: ${request.phoneNumber}`);

    // Simulate processing delay
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Generate mock transaction ID
    const transactionId = `MOCK-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    return {
      paymentId: request.paymentId || `payment-${transactionId}`,
      transactionId,
      status: PaymentStatus.PENDING,
      amount: request.amount,
      currency: request.currency || "MWK",
      reference: request.reference || transactionId,
      phoneNumber: request.phoneNumber,
      timestamp: new Date(),
      providerResponse: {
        mock: true,
        processedAt: new Date().toISOString(),
      },
    };
  }

  /**
   * Refresh payment status
   */
  async refreshStatus(
    transactionIds: string[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]> {
    logger.info(
      `[Mock Provider] Refreshing status for ${transactionIds.length} transactions`,
    );

    await new Promise((resolve) => setTimeout(resolve, 100));

    return transactionIds.map((txId) => ({
      paymentId: `payment-${txId}`,
      transactionId: txId,
      status: PaymentStatus.SUCCESS,
      amount: 0,
      currency: "MWK",
      reference: txId,
      phoneNumber: "+265000000000",
      timestamp: new Date(),
      providerResponse: {
        mock: true,
      },
    }));
  }

  /**
   * Refresh batch status
   */
  async refreshBatchStatus(
    batchId: string,
    providerBatchId: string | undefined,
    config: ProviderConfig,
  ): Promise<any> {
    logger.info(`[Mock Provider] Refreshing batch status: ${batchId}`);

    await new Promise((resolve) => setTimeout(resolve, 100));

    return {
      batchId,
      providerId: config.providerId,
      totalPayments: 10,
      successCount: 8,
      failureCount: 1,
      pendingCount: 1,
      unknownCount: 0,
      totalAmount: 10000,
      processedAmount: 8500,
      lastUpdated: new Date(),
    };
  }

  /**
   * Handle webhook event
   */
  async handleWebhook(
    payload: unknown,
    signature: string | undefined,
    config: ProviderConfig,
  ): Promise<{
    event: ProviderWebhookEventType;
    data: NormalizedPaymentResponse;
  }> {
    logger.info(`[Mock Provider] Handling webhook event`, payload);

    return {
      event: ProviderWebhookEventType.PAYMENT_SUCCESS,
      data: {
        paymentId: "mock-payment",
        transactionId: "MOCK-WEBHOOK",
        status: PaymentStatus.SUCCESS,
        amount: 0,
        currency: "MWK",
        reference: "webhook-ref",
        phoneNumber: "+265000000000",
        timestamp: new Date(),
        providerResponse: { mock: true },
      },
    };
  }

  /**
   * Cancel payment
   */
  async cancelPayment(
    transactionId: string,
    config: ProviderConfig,
  ): Promise<boolean> {
    logger.info(`[Mock Provider] Cancelling payment: ${transactionId}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
    return true;
  }

  /**
   * Get provider health status
   */
  async getHealthStatus(
    config: ProviderConfig,
  ): Promise<"HEALTHY" | "DEGRADED" | "OFFLINE"> {
    return "HEALTHY";
  }

  /**
   * Get supported currencies
   */
  async getSupportedCurrencies(): Promise<string[]> {
    return ["MWK", "USD", "ZMW"];
  }

  /**
   * Get supported countries
   */
  async getSupportedCountries(): Promise<string[]> {
    return ["MW", "TZ", "ZM"];
  }

  /**
   * Get provider capabilities
   */
  async getCapabilities(): Promise<{
    supportsBulkPayout: boolean;
    supportsScheduledPayout?: boolean;
    supportsCancellation?: boolean;
    minAmount?: number;
    maxAmount?: number;
  }> {
    return {
      supportsBulkPayout: true,
      supportsScheduledPayout: false,
      supportsCancellation: true,
      minAmount: 100,
      maxAmount: 1000000,
    };
  }
}

export const mockProvider = new MockProvider();
