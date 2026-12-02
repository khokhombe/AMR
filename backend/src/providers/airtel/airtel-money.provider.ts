/**
 * Airtel Money Provider Module
 * Implements IPaymentProvider interface for Airtel Money Mobile Money
 * Provides bulk payment, reconciliation, and webhook handling
 */

import axios, { AxiosInstance } from "axios";
import {
  IPaymentProvider,
  ProviderConfig,
  ProviderType,
  NormalizedPaymentRequest,
  NormalizedPaymentResponse,
  BatchStatus,
  PaymentStatus,
  ProviderWebhookEventType,
  ProviderError,
} from "@/types/provider.types";
import { AppError } from "@/utils/errors";
import crypto from "crypto";

export class AirtelMoneyProvider implements IPaymentProvider {
  type = ProviderType.AIRTEL_MONEY;
  name = "Airtel Money";
  version = "1.0.0";

  private client?: AxiosInstance;

  /**
   * Initialize Airtel Money provider
   * Validates configuration and sets up API client
   */
  async initialize(config: ProviderConfig): Promise<void> {
    if (!config.credentials.apiKey || !config.credentials.merchantId) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "INVALID_CONFIG",
        "Airtel Money requires apiKey and merchantId",
      );
    }

    this.client = axios.create({
      baseURL: config.baseUrl,
      timeout: 30000,
      headers: {
        Authorization: `Bearer ${config.credentials.apiKey}`,
        "Content-Type": "application/json",
        "X-Merchant-ID": config.credentials.merchantId,
      },
    });

    // Test connectivity
    try {
      await this.getHealthStatus(config);
    } catch (error) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "INITIALIZATION_FAILED",
        "Failed to initialize Airtel Money provider - cannot reach API",
        error,
      );
    }
  }

  /**
   * Validate Airtel Money credentials
   * Called during Settings → Providers setup
   */
  async validateCredentials(config: ProviderConfig): Promise<boolean> {
    try {
      if (!this.client) {
        this.client = axios.create({
          baseURL: config.baseUrl,
          timeout: 10000,
          headers: {
            Authorization: `Bearer ${config.credentials.apiKey}`,
            "Content-Type": "application/json",
            "X-Merchant-ID": config.credentials.merchantId,
          },
        });
      }

      // Try to make a simple API call to validate
      const response = await this.client.get("/v1/merchants/profile");
      return response.status === 200;
    } catch (error) {
      console.error(
        `Airtel Money credential validation failed for ${config.providerId}:`,
        error,
      );
      return false;
    }
  }

  /**
   * Initiate bulk payout
   * Submit a batch of payments to Airtel Money
   */
  async initiateBulkPayout(
    payments: NormalizedPaymentRequest[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]> {
    if (!this.client) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "NOT_INITIALIZED",
        "Provider not initialized",
      );
    }

    const responses: NormalizedPaymentResponse[] = [];

    try {
      // In production, call actual Airtel Money bulk payout API
      // For now, simulate the response
      for (const payment of payments) {
        const response = await this.initiatePayment(payment, config);
        responses.push(response);
      }

      return responses;
    } catch (error) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "BULK_PAYOUT_FAILED",
        "Failed to initiate bulk payout",
        error,
      );
    }
  }

  /**
   * Initiate a single payment
   */
  async initiatePayment(
    payment: NormalizedPaymentRequest,
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse> {
    if (!this.client) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "NOT_INITIALIZED",
        "Provider not initialized",
      );
    }

    try {
      // Simulate network delay
      await this.delay(500);

      // In production, call actual Airtel Money API:
      // const response = await this.client.post('/v1/payments/send', {
      //   msisdn: payment.phoneNumber,
      //   amount: payment.amount,
      //   externalReference: payment.reference,
      //   description: 'Payment from MMR',
      // });

      // Mock response for now
      const transactionId = `ATL-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      return {
        paymentId: payment.paymentId,
        transactionId,
        status: PaymentStatus.PROCESSING,
        amount: payment.amount,
        currency: payment.currency || "MWK",
        reference: payment.reference,
        phoneNumber: payment.phoneNumber,
        timestamp: new Date(),
        providerResponse: {
          merchantId: config.credentials.merchantId,
          requestId: transactionId,
        },
      };
    } catch (error) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "PAYMENT_INITIATION_FAILED",
        "Failed to initiate payment",
        error,
      );
    }
  }

  /**
   * Refresh payment status
   * Poll Airtel Money for updated transaction status
   */
  async refreshStatus(
    transactionIds: string[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]> {
    if (!this.client) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "NOT_INITIALIZED",
        "Provider not initialized",
      );
    }

    const responses: NormalizedPaymentResponse[] = [];

    try {
      for (const transactionId of transactionIds) {
        // In production: call Airtel Money status API
        // const response = await this.client.get(
        //   `/v1/payments/${transactionId}/status`
        // );

        // Mock response
        const statusMap: Record<string, PaymentStatus> = {
          PROCESSING: PaymentStatus.PROCESSING,
          SUCCESS: PaymentStatus.SUCCESS,
          FAILED: PaymentStatus.FAILED,
        };

        const mockStatus =
          statusMap[Math.floor(Math.random() * Object.keys(statusMap).length)];

        responses.push({
          paymentId: transactionId,
          transactionId,
          status: mockStatus,
          amount: 0,
          reference: "",
          phoneNumber: "",
          timestamp: new Date(),
        });
      }

      return responses;
    } catch (error) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "STATUS_REFRESH_FAILED",
        "Failed to refresh payment status",
        error,
      );
    }
  }

  /**
   * Refresh batch status
   */
  async refreshBatchStatus(
    batchId: string,
    providerBatchId: string | undefined,
    config: ProviderConfig,
  ): Promise<BatchStatus> {
    // In production, call Airtel Money batch status endpoint
    // For now, return mock status

    return {
      batchId,
      providerId: config.providerId,
      totalPayments: 0,
      successCount: 0,
      failureCount: 0,
      pendingCount: 0,
      unknownCount: 0,
      totalAmount: 0,
      processedAmount: 0,
      lastUpdated: new Date(),
      providerBatchId,
    };
  }

  /**
   * Handle incoming webhook from Airtel Money
   */
  async handleWebhook(
    payload: unknown,
    signature: string | undefined,
    config: ProviderConfig,
  ): Promise<{
    event: ProviderWebhookEventType;
    data: NormalizedPaymentResponse;
  }> {
    // Validate webhook signature
    if (!signature) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "WEBHOOK_VALIDATION_FAILED",
        "Missing webhook signature",
      );
    }

    if (!this.validateWebhookSignature(payload, signature, config)) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "WEBHOOK_SIGNATURE_INVALID",
        "Invalid webhook signature",
      );
    }

    // Parse payload
    const data = payload as {
      transactionId: string;
      status: string;
      amount: number;
      msisdn: string;
      reference: string;
      timestamp: string;
    };

    // Map Airtel status to normalized status
    const statusMap: Record<string, PaymentStatus> = {
      SENT: PaymentStatus.SUCCESS,
      FAILED: PaymentStatus.FAILED,
      REJECTED: PaymentStatus.REJECTED,
      PENDING: PaymentStatus.PENDING,
    };

    const eventTypeMap: Record<string, ProviderWebhookEventType> = {
      SENT: ProviderWebhookEventType.PAYMENT_SUCCESS,
      FAILED: ProviderWebhookEventType.PAYMENT_FAILED,
      REJECTED: ProviderWebhookEventType.PAYMENT_REJECTED,
      PENDING: ProviderWebhookEventType.PAYMENT_INITIATED,
    };

    return {
      event:
        eventTypeMap[data.status] || ProviderWebhookEventType.PAYMENT_INITIATED,
      data: {
        paymentId: data.transactionId,
        transactionId: data.transactionId,
        status: statusMap[data.status] || PaymentStatus.UNKNOWN,
        amount: data.amount,
        reference: data.reference,
        phoneNumber: data.msisdn,
        timestamp: new Date(data.timestamp),
      },
    };
  }

  /**
   * Cancel a pending payment
   */
  async cancelPayment(
    transactionId: string,
    config: ProviderConfig,
  ): Promise<boolean> {
    if (!this.client) {
      throw new ProviderError(
        config.providerId,
        ProviderType.AIRTEL_MONEY,
        "NOT_INITIALIZED",
        "Provider not initialized",
      );
    }

    try {
      // In production: call Airtel Money cancel endpoint
      // await this.client.post(`/v1/payments/${transactionId}/cancel`);

      // For now, return success for mock
      return true;
    } catch (error) {
      console.error(`Failed to cancel payment ${transactionId}:`, error);
      return false;
    }
  }

  /**
   * Get provider health status
   */
  async getHealthStatus(
    config: ProviderConfig,
  ): Promise<"HEALTHY" | "DEGRADED" | "OFFLINE"> {
    if (!this.client) {
      return "OFFLINE";
    }

    try {
      const response = await this.client.get("/v1/merchants/health", {
        timeout: 5000,
      });
      return response.status === 200 ? "HEALTHY" : "DEGRADED";
    } catch (error) {
      return "OFFLINE";
    }
  }

  /**
   * Get supported currencies
   */
  async getSupportedCurrencies(): Promise<string[]> {
    return ["MWK"]; // Malawi Kwacha
  }

  /**
   * Get supported countries
   */
  async getSupportedCountries(): Promise<string[]> {
    return ["MW"]; // Malawi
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
      minAmount: 100, // MWK
      maxAmount: 50000000, // MWK
    };
  }

  // Private helper methods

  /**
   * Validate webhook signature using HMAC-SHA256
   */
  private validateWebhookSignature(
    payload: unknown,
    signature: string,
    config: ProviderConfig,
  ): boolean {
    if (!config.webhookSecret) {
      return false;
    }

    const payloadString =
      typeof payload === "string" ? payload : JSON.stringify(payload);
    const expectedSignature = crypto
      .createHmac("sha256", config.webhookSecret)
      .update(payloadString)
      .digest("hex");

    return signature === expectedSignature;
  }

  /**
   * Utility: delay for simulating network calls
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const airtelMoneyProvider = new AirtelMoneyProvider();
