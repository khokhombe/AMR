# 📱 MMR Providers – Implementation Guide for Future Integrations

**Status**: Provider framework complete. Ready for TNM Mpamba, bank aggregators, and USSD gateways.

---

## Quick Reference: How to Add a New Provider

### 1. Create Provider Module

Create a new folder: `/backend/src/providers/{provider-name}/`

Implement the interface:

```typescript
// /backend/src/providers/mpamba/tnm-mpamba.provider.ts
import { IPaymentProvider, ProviderConfig, ProviderType, ... } from "@/types/provider.types";

export class TNMMpambaProvider implements IPaymentProvider {
  type = ProviderType.TNM_MPAMBA;
  name = "TNM Mpamba";
  version = "1.0.0";

  // Implement all required methods:
  async initialize(config: ProviderConfig): Promise<void> { ... }
  async validateCredentials(config: ProviderConfig): Promise<boolean> { ... }
  async initiateBulkPayout(...): Promise<NormalizedPaymentResponse[]> { ... }
  async initiatePayment(...): Promise<NormalizedPaymentResponse> { ... }
  async refreshStatus(...): Promise<NormalizedPaymentResponse[]> { ... }
  async handleWebhook(...): Promise<{ event, data }> { ... }
  // ... implement all interface methods
}

export const tnmMpambaProvider = new TNMMpambaProvider();
```

### 2. Register Provider in Initialization Service

Update `provider-initialization.service.ts`:

```typescript
async loadProvider(dbProvider) {
  // ... existing code ...
  switch (dbProvider.type) {
    case ProviderType.AIRTEL_MONEY:
      providerInstance = airtelMoneyProvider;
      break;
    case ProviderType.TNM_MPAMBA:           // ← ADD THIS
      providerInstance = tnmMpambaProvider;
      break;
    default:
      throw new Error(`Unsupported provider type: ${dbProvider.type}`);
  }
  // ... continue ...
}
```

### 3. Database Entry Created Automatically

When admin adds provider via Settings → Providers, database entry is created in `Provider` table.

### 4. Sidebar Integration (Optional)

Providers automatically appear in Settings. To show in main sidebar under integrations:

Update `/frontend/src/components/Sidebar.tsx`:

```typescript
const enabledProviders = useQuery(() =>
  apiClient.get('/api/admin/providers?enabled=true')
);

// In sidebar, show enabled providers:
{enabledProviders.data?.map(provider => (
  <SidebarItem
    icon={getProviderIcon(provider.type)}
    label={provider.name}
    path={`/providers/${provider.providerId}`}
  />
))}
```

---

## Provider Interface Methods – Detailed

### 1. `initialize(config: ProviderConfig): Promise<void>`

**Purpose**: Initialize provider with credentials, set up API client, validate connectivity.

**Called**: During app startup for each enabled provider, and when admin tests credentials.

**Should**:

- Validate config has required credentials (apiKey, merchantId, etc.)
- Create API client (axios, fetch, etc.) with proper auth headers
- Test connectivity (call a health/profile endpoint)
- Throw `ProviderError` if config is invalid or provider unreachable

**Example (Airtel)**:

```typescript
async initialize(config: ProviderConfig): Promise<void> {
  if (!config.credentials.apiKey || !config.credentials.merchantId) {
    throw new ProviderError(..., "INVALID_CONFIG", "Missing apiKey or merchantId");
  }

  this.client = axios.create({
    baseURL: config.baseUrl,
    headers: {
      Authorization: `Bearer ${config.credentials.apiKey}`,
      "X-Merchant-ID": config.credentials.merchantId,
    },
  });

  // Test connectivity
  const health = await this.client.get("/v1/merchants/health");
  if (health.status !== 200) {
    throw new ProviderError(..., "INIT_FAILED", "Cannot reach provider API");
  }
}
```

---

### 2. `validateCredentials(config: ProviderConfig): Promise<boolean>`

**Purpose**: Verify credentials without throwing errors. Used in Settings UI to test connection.

**Called**: When admin clicks "Test Credentials" in Settings → Providers.

**Returns**: `true` if valid, `false` if invalid.

**Should**:

- NOT throw errors (return false instead)
- Make a quick API call to verify
- Validate webhook secret if provided
- Return boolean result

**Example**:

```typescript
async validateCredentials(config: ProviderConfig): Promise<boolean> {
  try {
    const response = await this.client.get("/v1/merchants/profile", {
      headers: { Authorization: `Bearer ${config.credentials.apiKey}` },
    });
    return response.status === 200;
  } catch {
    return false; // Don't throw, just return false
  }
}
```

---

### 3. `initiateBulkPayout(payments, config): Promise<NormalizedPaymentResponse[]>`

**Purpose**: Submit a batch of payments to the provider. Core entry point for batch processing.

**Called**: From `PaymentService.processBatch()`.

**Input**: Array of `NormalizedPaymentRequest` (provider-agnostic).

**Returns**: Array of `NormalizedPaymentResponse` (normalized status for core platform).

**Should**:

- Accept provider-agnostic payment data
- Convert to provider-specific format
- Submit to provider's bulk API (or loop initiatePayment if no bulk API)
- Map provider status back to `PaymentStatus` enum (PENDING, PROCESSING, SUCCESS, FAILED, etc.)
- Handle provider-specific errors gracefully

**Example**:

```typescript
async initiateBulkPayout(
  payments: NormalizedPaymentRequest[],
  config: ProviderConfig,
): Promise<NormalizedPaymentResponse[]> {
  const responses = [];

  for (const payment of payments) {
    try {
      const response = await this.initiatePayment(payment, config);
      responses.push(response);
    } catch (error) {
      // Record failure with error message
      responses.push({
        paymentId: payment.paymentId,
        transactionId: `ERROR-${Date.now()}`,
        status: PaymentStatus.FAILED,
        amount: payment.amount,
        reference: payment.reference,
        phoneNumber: payment.phoneNumber,
        timestamp: new Date(),
        errorMessage: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return responses;
}
```

---

### 4. `initiatePayment(payment, config): Promise<NormalizedPaymentResponse>`

**Purpose**: Send a single payment.

**Called**: From `initiateBulkPayout()` or `PaymentService.processPaymentItem()`.

**Example**:

```typescript
async initiatePayment(
  payment: NormalizedPaymentRequest,
  config: ProviderConfig,
): Promise<NormalizedPaymentResponse> {
  const response = await this.client.post("/v1/payments/send", {
    msisdn: payment.phoneNumber,
    amount: payment.amount,
    externalRef: payment.reference,
  });

  return {
    paymentId: payment.paymentId,
    transactionId: response.data.transactionId,
    status: this.mapStatus(response.data.status), // Map to PaymentStatus
    amount: payment.amount,
    currency: payment.currency || "MWK",
    reference: payment.reference,
    phoneNumber: payment.phoneNumber,
    timestamp: new Date(),
    providerResponse: response.data, // Store full response
  };
}
```

---

### 5. `refreshStatus(transactionIds, config): Promise<NormalizedPaymentResponse[]>`

**Purpose**: Poll provider for updated transaction status. Used during reconciliation.

**Called**: From `PaymentService.refreshPaymentStatus()` and reconciliation service.

**Example**:

```typescript
async refreshStatus(
  transactionIds: string[],
  config: ProviderConfig,
): Promise<NormalizedPaymentResponse[]> {
  const responses = [];

  for (const txId of transactionIds) {
    const response = await this.client.get(`/v1/payments/${txId}/status`);

    responses.push({
      transactionId: txId,
      status: this.mapStatus(response.data.status),
      // ... other fields
    });
  }

  return responses;
}
```

---

### 6. `handleWebhook(payload, signature, config): Promise<{ event, data }>`

**Purpose**: Handle incoming async notifications from provider (payment status updates, reconciliation data, etc.).

**Called**: From webhook handler route when provider posts to `/webhooks/provider/{providerId}`.

**Should**:

- Validate webhook signature using HMAC or provider's verification method
- Parse payload
- Map to `ProviderWebhookEventType` (PAYMENT_SUCCESS, PAYMENT_FAILED, etc.)
- Return normalized payment response

**Example**:

```typescript
async handleWebhook(payload, signature, config) {
  // Validate signature
  if (!this.validateSignature(payload, signature, config.webhookSecret)) {
    throw new ProviderError(..., "INVALID_SIGNATURE", "Invalid webhook");
  }

  const data = payload as AirtelWebhookPayload;

  // Map event type
  const eventType = data.status === "SENT"
    ? ProviderWebhookEventType.PAYMENT_SUCCESS
    : ProviderWebhookEventType.PAYMENT_FAILED;

  return {
    event: eventType,
    data: {
      transactionId: data.transactionId,
      status: this.mapStatus(data.status),
      // ...
    },
  };
}

private validateSignature(payload, signature, secret): boolean {
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(JSON.stringify(payload))
    .digest("hex");
  return signature === expectedSig;
}
```

---

### 7. `getHealthStatus(config): Promise<"HEALTHY" | "DEGRADED" | "OFFLINE">`

**Purpose**: Determine provider availability. Used for dashboard monitoring.

**Example**:

```typescript
async getHealthStatus(config): Promise<"HEALTHY" | "DEGRADED" | "OFFLINE"> {
  try {
    const response = await this.client.get("/v1/health", { timeout: 5000 });
    return response.status === 200 ? "HEALTHY" : "DEGRADED";
  } catch {
    return "OFFLINE";
  }
}
```

---

### 8. `getSupportedCurrencies() & getSupportedCountries()`

**Purpose**: Return list of currencies and countries supported.

**Used**: In batch creation UI to validate recipient phone numbers and currency selection.

**Example**:

```typescript
async getSupportedCurrencies(): Promise<string[]> {
  return ["MWK"]; // Malawi Kwacha only
}

async getSupportedCountries(): Promise<string[]> {
  return ["MW"]; // Malawi only
}
```

---

### 9. `getCapabilities(): Promise<{...}>`

**Purpose**: Return provider-specific features and limits.

**Example**:

```typescript
async getCapabilities() {
  return {
    supportsBulkPayout: true,
    supportsScheduledPayout: false,
    supportsCancellation: true,
    minAmount: 100,      // MWK
    maxAmount: 50000000, // MWK
  };
}
```

---

### 10. `cancelPayment(transactionId, config): Promise<boolean>`

**Purpose**: Attempt to cancel a pending payment.

**Returns**: `true` if cancellation succeeded, `false` if not supported or failed.

---

## Planned Providers

### ✅ Airtel Money

- **Status**: Complete (reference implementation)
- **Countries**: MW (Malawi)
- **API**: REST + Webhooks
- **Module**: `/backend/src/providers/airtel/`

### 🔄 TNM Mpamba (Tanzania)

- **Status**: Stub ready (methods throw NOT_IMPLEMENTED)
- **Countries**: TZ (Tanzania)
- **API**: [Mpamba API docs](https://tnm.co.tz/business/api)
- **Module**: `/backend/src/providers/mpamba/`
- **Setup**:
  1. Replace stub with real implementation
  2. Register in provider-initialization.service.ts
  3. Test credentials
  4. Enable in Settings → Providers

### 🔄 Bank Aggregator

- **Status**: Not started
- **Countries**: MW, TZ, ZM, KE
- **API**: Multiple bank APIs unified
- **Module**: `/backend/src/providers/bank-aggregator/`

### 🔄 USSD Gateway

- **Status**: Not started
- **Countries**: MW, TZ, ZM, KE
- **API**: USSD push/pull
- **Module**: `/backend/src/providers/ussd-gateway/`

---

## Database Schema

When a provider is added, a `Provider` record is created:

```prisma
model Provider {
  id                   String       @id           // e.g., "airtel-malawi"
  type                 ProviderType              // AIRTEL_MONEY, TNM_MPAMBA, etc.
  name                 String                    // "Airtel Money Malawi"
  enabled              Boolean      @default(true)
  isDefault            Boolean      @default(false)
  apiUrl               String                    // API base URL
  credentials          Json                      // Encrypted { apiKey, merchantId, ... }
  webhookSecret        String?                   // For webhook signature validation
  webhookUrl           String?                   // Where provider sends webhooks
  rateLimit            Json?                     // { requestsPerSecond, maxRetries, ... }
  metadata             Json?                     // Custom provider-specific data
  logoUrl              String?
  description          String?
  supportedCountries   String[]
  createdAt            DateTime     @default(now())
  updatedAt            DateTime     @updatedAt
  lastHealthCheck      DateTime?
  healthStatus         String       @default("OFFLINE")

  // Relations
  batches  Batch[]      // Batches using this provider
  payments Payment[]    // Payments processed by this provider
}
```

---

## API Endpoints (Backend)

### Admin Provider Management

```
GET    /api/admin/providers               List all providers
POST   /api/admin/providers               Create new provider
GET    /api/admin/providers/{id}          Get provider details
PATCH  /api/admin/providers/{id}          Update provider (enable/disable/set default)
DELETE /api/admin/providers/{id}          Delete provider
POST   /api/admin/providers/{id}/test     Test credentials
GET    /api/admin/providers/health        Get all providers' health status
```

### Webhooks

```
POST   /api/webhooks/providers/{providerId}   Handle provider webhook
```

---

## Frontend Integration Points

### 1. Settings → Providers Page

**File**: `/frontend/src/pages/SettingsProviders.tsx`

- List all providers with enable/disable toggles
- Add new provider form
- Test credentials button
- Set default provider
- Delete provider
- View health status

### 2. Batch Creation

**File**: `/frontend/src/pages/CreateBatchPage.tsx`

- Dropdown to select provider
- Auto-select default provider
- Show provider capabilities (min/max amount)
- Validate currency support
- Validate phone number format per provider

### 3. Dashboard/Monitoring

Show provider health status and recent activity.

---

## Testing a New Provider

### Unit Tests

```typescript
// /backend/tests/providers/tnm-mpamba.provider.test.ts
describe("TNM Mpamba Provider", () => {
  it("should initialize with valid credentials", async () => {
    const config = {
      /* valid config */
    };
    const provider = new TNMMpambaProvider();
    await expect(provider.initialize(config)).resolves.not.toThrow();
  });

  it("should validate credentials", async () => {
    const result = await provider.validateCredentials(config);
    expect(result).toBe(true);
  });

  it("should initiate payment and normalize response", async () => {
    const payment = {
      /* normalized request */
    };
    const response = await provider.initiatePayment(payment, config);
    expect(response.transactionId).toBeDefined();
    expect(Object.values(PaymentStatus)).toContain(response.status);
  });

  it("should handle webhook correctly", async () => {
    const payload = {
      /* webhook data */
    };
    const result = await provider.handleWebhook(payload, signature, config);
    expect(result.event).toBeDefined();
    expect(result.data.status).toBeDefined();
  });
});
```

### Integration Test

1. Add provider in Settings UI
2. Click "Test Credentials" and verify it passes
3. Create a batch and select the provider
4. Submit test payment
5. Verify payment appears in list with correct status
6. Test webhook handling (if applicable)

---

## Security Considerations

### Credential Storage

- ✅ Stored in `Provider.credentials` JSON field (should be encrypted at rest)
- ✅ Never logged or exposed in API responses
- ✅ Use environment variables for default/test credentials

### Webhook Validation

- ✅ Always validate webhook signature using provider's secret
- ✅ Reject unsigned webhooks
- ✅ Log suspicious webhook attempts

### API Rate Limiting

- ✅ Implement provider's rate limits in `rateLimit` config
- ✅ Respect max retries and backoff
- ✅ Queue bulk payments if provider has limits

### Error Handling

- ✅ Never expose sensitive data in error messages
- ✅ Log full errors internally for debugging
- ✅ Return sanitized errors to frontend

---

## Troubleshooting

### "Provider not found" error

- Check provider is registered in `provider-initialization.service.ts`
- Verify provider is enabled in database
- Check provider record exists in `Provider` table

### "Invalid credentials" when testing

- Verify API key and merchant ID are correct
- Check API URL is reachable (use curl)
- Verify webhook secret if provided
- Check provider supports your IP/region

### Webhook not received

- Verify webhook URL is publicly accessible
- Check provider has correct webhook URL (Settings → Providers)
- Verify webhook signature validation logic
- Check logs for webhook POST errors

### Status not updating during reconciliation

- Verify provider's `refreshStatus()` implementation
- Check transaction ID is passed correctly
- Verify provider's API for transaction status endpoint
- Check network/API rate limiting

---

## Next Steps

1. **Implement TNM Mpamba** (Tanzania expansion)
2. **Add Bank Aggregator** (Kenya, Zambia)
3. **Add USSD Gateway** (Multi-country fallback)
4. **Multi-provider batches** (split payout across providers)
5. **Provider-specific webhooks** (direct reconciliation feeds)
6. **Provider analytics** (per-provider success rates, latency, etc.)

---

## Questions?

Refer to `/backend/src/types/provider.types.ts` for interface definitions.
Check `/backend/src/providers/airtel/` for complete reference implementation.
