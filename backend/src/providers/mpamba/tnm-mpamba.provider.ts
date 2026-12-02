/**
 * TNM Mpamba Provider Module (Stub)
 * Implements IPaymentProvider interface for TNM Mpamba Mobile Money
 *
 * STATUS: Stub for future implementation
 * When enabled: Copy this file and implement methods for Mpamba API
 */

import {
  IPaymentProvider,
  ProviderConfig,
  ProviderType,
  NormalizedPaymentRequest,
  NormalizedPaymentResponse,
  BatchStatus,
  ProviderWebhookEventType,
  ProviderError,
} from "@/types/provider.types";

export class TNMMpambaProvider implements IPaymentProvider {
  type = ProviderType.TNM_MPAMBA;
  name = "TNM Mpamba";
  version = "1.0.0";

  async initialize(config: ProviderConfig): Promise<void> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented. Implementation coming soon.",
    );
  }

  async validateCredentials(config: ProviderConfig): Promise<boolean> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented",
    );
  }

  async initiateBulkPayout(
    payments: NormalizedPaymentRequest[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented",
    );
  }

  async initiatePayment(
    payment: NormalizedPaymentRequest,
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented",
    );
  }

  async refreshStatus(
    transactionIds: string[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented",
    );
  }

  async refreshBatchStatus(
    batchId: string,
    providerBatchId: string | undefined,
    config: ProviderConfig,
  ): Promise<BatchStatus> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented",
    );
  }

  async handleWebhook(
    payload: unknown,
    signature: string | undefined,
    config: ProviderConfig,
  ): Promise<{
    event: ProviderWebhookEventType;
    data: NormalizedPaymentResponse;
  }> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented",
    );
  }

  async cancelPayment(
    transactionId: string,
    config: ProviderConfig,
  ): Promise<boolean> {
    throw new ProviderError(
      config.providerId,
      ProviderType.TNM_MPAMBA,
      "NOT_IMPLEMENTED",
      "TNM Mpamba provider is not yet implemented",
    );
  }

  async getHealthStatus(
    config: ProviderConfig,
  ): Promise<"HEALTHY" | "DEGRADED" | "OFFLINE"> {
    return "OFFLINE";
  }

  async getSupportedCurrencies(): Promise<string[]> {
    return ["TZS"]; // Tanzanian Shilling (for when implemented)
  }

  async getSupportedCountries(): Promise<string[]> {
    return ["TZ"]; // Tanzania (for when implemented)
  }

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
    };
  }
}

export const tnmMpambaProvider = new TNMMpambaProvider();
