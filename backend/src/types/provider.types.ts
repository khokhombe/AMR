/**
 * Provider Interface & Types
 * Defines the contract that all payment providers must implement
 * Ensures provider-agnostic core platform with pluggable provider modules
 */

/**
 * Payment status standardized across all providers
 */
export enum PaymentStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
  REJECTED = "REJECTED",
  CANCELLED = "CANCELLED",
  UNKNOWN = "UNKNOWN",
}

/**
 * Provider types supported by MMR platform
 */
export enum ProviderType {
  AIRTEL_MONEY = "AIRTEL_MONEY",
  TNM_MPAMBA = "TNM_MPAMBA",
  BANK_AGGREGATOR = "BANK_AGGREGATOR",
  USSD_GATEWAY = "USSD_GATEWAY",
}

/**
 * Webhook event types from providers
 */
export enum ProviderWebhookEventType {
  PAYMENT_INITIATED = "PAYMENT_INITIATED",
  PAYMENT_SUCCESS = "PAYMENT_SUCCESS",
  PAYMENT_FAILED = "PAYMENT_FAILED",
  PAYMENT_REJECTED = "PAYMENT_REJECTED",
  PAYMENT_TIMEOUT = "PAYMENT_TIMEOUT",
  PAYMENT_CANCELLED = "PAYMENT_CANCELLED",
  RECONCILIATION_AVAILABLE = "RECONCILIATION_AVAILABLE",
}

/**
 * Configuration for a provider instance
 * Stored securely in database - contains auth credentials, API keys, etc.
 */
export interface ProviderConfig {
  providerId: string; // Unique identifier for this provider instance
  type: ProviderType;
  name: string; // Display name (e.g., "Airtel Money Malawi")
  enabled: boolean;
  isDefault?: boolean;

  // Provider-specific configuration
  credentials: {
    apiKey?: string;
    apiSecret?: string;
    merchantId?: string;
    username?: string;
    password?: string;
    [key: string]: string | undefined;
  };

  // API endpoints
  baseUrl: string;
  webhookSecret?: string;
  webhookUrl?: string;

  // Rate limiting and retry config
  rateLimit?: {
    requestsPerSecond?: number;
    maxRetries?: number;
    retryDelayMs?: number;
  };

  // Custom fields for provider-specific features
  metadata?: {
    [key: string]: unknown;
  };

  // Provider branding/assets
  logoUrl?: string;
  description?: string;
  supportedCountries?: string[];

  // Status
  createdAt?: Date;
  updatedAt?: Date;
  lastHealthCheck?: Date;
  healthStatus?: "HEALTHY" | "DEGRADED" | "OFFLINE";
}

/**
 * Normalized payment request (provider-agnostic)
 * Core app sends this to any provider module
 */
export interface NormalizedPaymentRequest {
  batchId: string;
  paymentId: string; // Unique payment within batch
  phoneNumber: string;
  amount: number; // In smallest currency unit (e.g., cents for USD)
  currency?: string; // ISO 4217 code (default: MWK for Malawi)
  reference: string; // Unique reference from client
  recipientName?: string;
  metadata?: {
    [key: string]: unknown;
  };
}

/**
 * Normalized payment response from any provider
 * Core app uses this for reconciliation regardless of provider
 */
export interface NormalizedPaymentResponse {
  paymentId: string;
  transactionId: string; // Provider's transaction ID
  status: PaymentStatus;
  amount: number;
  currency?: string;
  reference: string;
  phoneNumber: string;
  timestamp: Date;
  providerResponse?: {
    [key: string]: unknown;
  };
  errorMessage?: string;
  errorCode?: string;
}

/**
 * Batch status for reconciliation
 */
export interface BatchStatus {
  batchId: string;
  providerId: string;
  totalPayments: number;
  successCount: number;
  failureCount: number;
  pendingCount: number;
  unknownCount: number;
  totalAmount: number;
  processedAmount: number;
  lastUpdated: Date;
  providerBatchId?: string; // Provider's internal batch ID if available
}

/**
 * Core Provider Interface Contract
 * All providers must implement these methods
 */
export interface IPaymentProvider {
  // Provider identification
  type: ProviderType;
  name: string;
  version: string;

  /**
   * Initialize provider with configuration
   * Called on startup and when provider is enabled
   * Validates that provider is ready to handle payments
   */
  initialize(config: ProviderConfig): Promise<void>;

  /**
   * Verify provider credentials and connectivity
   * Used in Settings → Providers UI to test connection
   * Returns true if provider is reachable and credentials are valid
   */
  validateCredentials(config: ProviderConfig): Promise<boolean>;

  /**
   * Initiate a bulk payout (batch of payments)
   * Submits all payments to the provider
   * Returns immediately with provisional status; actual payment happens async
   */
  initiateBulkPayout(
    payments: NormalizedPaymentRequest[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]>;

  /**
   * Initiate a single payment
   * Standalone payment not part of a batch
   */
  initiatePayment(
    payment: NormalizedPaymentRequest,
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse>;

  /**
   * Refresh transaction status
   * Poll provider for updated status of one or more payments
   * Used during reconciliation to get latest status
   */
  refreshStatus(
    transactionIds: string[],
    config: ProviderConfig,
  ): Promise<NormalizedPaymentResponse[]>;

  /**
   * Refresh batch status
   * Poll provider for updated status of entire batch
   */
  refreshBatchStatus(
    batchId: string,
    providerBatchId: string | undefined,
    config: ProviderConfig,
  ): Promise<BatchStatus>;

  /**
   * Handle incoming webhook from provider
   * Called when provider sends async notifications (payment status updates, etc.)
   * Must validate webhook signature for security
   * Returns normalized payment response
   */
  handleWebhook(
    payload: unknown,
    signature: string | undefined,
    config: ProviderConfig,
  ): Promise<{
    event: ProviderWebhookEventType;
    data: NormalizedPaymentResponse;
  }>;

  /**
   * Cancel a pending payment
   * Some providers support cancellation; return false if not supported
   */
  cancelPayment(
    transactionId: string,
    config: ProviderConfig,
  ): Promise<boolean>;

  /**
   * Get provider health status
   * Used for monitoring and dashboard display
   */
  getHealthStatus(
    config: ProviderConfig,
  ): Promise<"HEALTHY" | "DEGRADED" | "OFFLINE">;

  /**
   * Get supported currencies for this provider
   * Used in batch creation UI to show available currency options
   */
  getSupportedCurrencies(): Promise<string[]>;

  /**
   * Get supported countries for this provider
   * Used in batch creation UI to validate phone numbers
   */
  getSupportedCountries(): Promise<string[]>;

  /**
   * Get provider-specific metadata or capabilities
   * Can be used to expose provider-unique features to UI
   */
  getCapabilities(): Promise<{
    supportsBulkPayout: boolean;
    supportsScheduledPayout?: boolean;
    supportsCancellation?: boolean;
    minAmount?: number;
    maxAmount?: number;
    [key: string]: unknown;
  }>;
}

/**
 * Provider Registry
 * Stores loaded provider modules with their configs
 */
export interface ProviderRegistry {
  providers: Map<string, IPaymentProvider>;
  configs: Map<string, ProviderConfig>;
  defaultProviderId?: string;
}

/**
 * Provider Error for standardized error handling
 */
export class ProviderError extends Error {
  constructor(
    public providerId: string,
    public providerType: ProviderType,
    public code: string,
    message: string,
    public originalError?: unknown,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/**
 * Webhook Signature Validation
 */
export interface WebhookSignatureValidator {
  validate(
    payload: string,
    signature: string,
    secret: string,
  ): Promise<boolean>;
}
