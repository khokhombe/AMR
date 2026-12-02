import { Decimal } from "@prisma/client/runtime/library";
import { logger } from "@/utils/logger";

/**
 * PaymentProvider Interface
 * Gateway-agnostic abstraction for processing payments.
 * Implement this interface to add new payment gateways (Stripe, Paystack, Flutterwave, etc.)
 */
export interface PaymentProvider {
  /** Provider identifier */
  readonly name: string;

  /** Initialize a new payment/checkout session */
  createCheckoutSession(params: {
    organizationId: string;
    amount: Decimal;
    currency: string;
    planId: string;
    customerEmail: string;
    customerName: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutSessionResult>;

  /** Verify a payment was successful */
  verifyPayment(paymentId: string): Promise<PaymentVerificationResult>;

  /** Process a refund */
  refundPayment(paymentId: string, amount?: Decimal): Promise<RefundResult>;

  /** Get payment status */
  getPaymentStatus(paymentId: string): Promise<PaymentStatusResult>;
}

export interface CheckoutSessionResult {
  sessionId: string;
  sessionUrl: string | null; // null for manual/offline payments
  status: "created" | "pending" | "error";
  providerMetadata?: Record<string, any>;
}

export interface PaymentVerificationResult {
  verified: boolean;
  paymentId: string;
  amount: Decimal;
  currency: string;
  status: "paid" | "pending" | "failed" | "refunded";
  paidAt?: Date;
  providerMetadata?: Record<string, any>;
}

export interface RefundResult {
  success: boolean;
  refundId?: string;
  amount?: Decimal;
  status?: "pending" | "completed" | "failed";
  error?: string;
}

export interface PaymentStatusResult {
  paymentId: string;
  status: "pending" | "processing" | "paid" | "failed" | "refunded";
  amount: Decimal;
  currency: string;
  lastUpdated: Date;
}

/**
 * ManualPaymentProvider
 * For manual/offline payments (bank transfer, check, cash).
 * Admin records payment after verifying receipt.
 */
export class ManualPaymentProvider implements PaymentProvider {
  readonly name = "manual";

  async createCheckoutSession(params: {
    organizationId: string;
    amount: Decimal;
    currency: string;
    planId: string;
    customerEmail: string;
    customerName: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutSessionResult> {
    const sessionId = `manual_${Date.now()}_${params.organizationId.substring(0, 8)}`;
    
    logger.info(`Created manual checkout session ${sessionId} for org ${params.organizationId}`);
    
    return {
      sessionId,
      sessionUrl: null, // No URL for manual payments
      status: "created",
      providerMetadata: {
        type: "manual",
        instructions: "Please transfer the amount to the provided bank account and send proof of payment to support@amr.com",
        amount: params.amount.toNumber(),
        currency: params.currency,
        planId: params.planId,
      },
    };
  }

  async verifyPayment(paymentId: string): Promise<PaymentVerificationResult> {
    // For manual payments, verification is done by admin action
    logger.info(`Manual payment verification requested for ${paymentId}`);
    
    return {
      verified: false, // Requires manual admin verification
      paymentId,
      amount: new Decimal(0),
      currency: "USD",
      status: "pending",
      providerMetadata: {
        type: "manual",
        message: "Payment requires manual verification by admin",
      },
    };
  }

  async refundPayment(paymentId: string, amount?: Decimal): Promise<RefundResult> {
    // Manual refunds require admin to process offline
    logger.info(`Manual refund requested for ${paymentId}`);
    
    return {
      success: true,
      status: "pending",
      amount,
      providerMetadata: {
        type: "manual",
        message: "Refund will be processed manually. Please verify transfer.",
      },
    } as any;
  }

  async getPaymentStatus(paymentId: string): Promise<PaymentStatusResult> {
    return {
      paymentId,
      status: "pending",
      amount: new Decimal(0),
      currency: "USD",
      lastUpdated: new Date(),
    };
  }
}

/**
 * PaymentProviderFactory
 * Creates the appropriate payment provider based on configuration.
 */
export class PaymentProviderFactory {
  private static providers: Map<string, PaymentProvider> = new Map();

  static register(name: string, provider: PaymentProvider) {
    this.providers.set(name, provider);
  }

  static get(name: string): PaymentProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`Payment provider '${name}' not registered. Available: ${Array.from(this.providers.keys()).join(", ")}`);
    }
    return provider;
  }

  static getDefault(): PaymentProvider {
    return this.get("manual");
  }

  static getAvailable(): string[] {
    return Array.from(this.providers.keys());
  }
}

// Register default provider
PaymentProviderFactory.register("manual", new ManualPaymentProvider());
