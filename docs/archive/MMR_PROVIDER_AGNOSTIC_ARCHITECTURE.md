# 📱 MMR (Mobile Money Reconciliation) – Provider-Agnostic Architecture Strategy

**Date**: January 2026
**Status**: Architecture complete | Ready for implementation

---

## Executive Summary

MMR has been **redesigned from provider-specific (AMR) to provider-agnostic architecture**. The platform now supports ANY mobile money provider through a pluggable module system. This enables:

- **Multi-market expansion**: Same codebase works in Malawi, Tanzania, Kenya, Zambia, etc.
- **Reduced vendor lock-in**: Not dependent on single provider
- **Scalable integrations**: Add new providers via Settings UI without code changes
- **Future-proof foundation**: Built for 100+ providers

---

## Architecture Overview

### 1. Core Platform (Provider-Agnostic)

```
┌─────────────────────────────────────────────┐
│           MMR Core Platform                  │
├─────────────────────────────────────────────┤
│  • Batch Management                          │
│  • Reconciliation Engine                     │
│  • Reporting & Analytics                     │
│  • Audit Logs & Compliance                   │
│  • Settings & Administration                 │
└────────────┬────────────────────────────────┘
             │
             │ Works with normalized data
             │ Providers abstract details
             ↓
┌─────────────────────────────────────────────┐
│      Provider Registry (Central Hub)         │
├─────────────────────────────────────────────┤
│  • Loads enabled providers                   │
│  • Routes payments to correct provider       │
│  • Maps provider-specific ↔ normalized       │
│  • Manages provider lifecycle                │
└────────────┬────────────────────────────────┘
             │
      ┌──────┴─────────┬──────────────┐
      ↓                ↓              ↓
  ┌────────┐      ┌─────────┐   ┌──────────┐
  │ Airtel │      │ Mpamba  │   │  Banks   │
  │ Money  │      │ (TZ)    │   │(Agg.)    │
  │(MW)    │      └─────────┘   └──────────┘
  └────────┘
```

### 2. Provider Interface Contract

Every provider implements the same interface:

```typescript
interface IPaymentProvider {
  // Setup & validation
  initialize(config); // Load credentials, setup API client
  validateCredentials(config); // Test connectivity

  // Payment operations
  initiateBulkPayout(payments); // Submit batch
  initiatePayment(payment); // Submit single payment
  refreshStatus(transactionIds); // Get latest status

  // Async notifications
  handleWebhook(payload, signature); // Process provider callbacks

  // Metadata
  getSupportedCurrencies();
  getSupportedCountries();
  getCapabilities();
  getHealthStatus();
}
```

### 3. Provider Module Structure

Each provider is a self-contained module:

```
/backend/src/providers/
├── airtel/
│   ├── index.ts
│   └── airtel-money.provider.ts      (Implements IPaymentProvider)
├── mpamba/
│   ├── index.ts
│   └── tnm-mpamba.provider.ts        (Ready for implementation)
└── bank-aggregator/
    ├── index.ts
    └── bank-aggregator.provider.ts   (Ready for implementation)
```

### 4. Database Schema

New `Provider` model tracks provider configuration:

```prisma
model Provider {
  id              String       @id
  type            ProviderType      // AIRTEL_MONEY, TNM_MPAMBA, etc.
  name            String             // Display name
  enabled         Boolean            // Is this provider available?
  isDefault       Boolean            // Default for new batches
  apiUrl          String             // Provider's API base URL
  credentials     Json               // { apiKey, merchantId, ... }
  webhookSecret   String?            // For webhook validation
  metadata        Json?              // Provider-specific config
  healthStatus    String             // HEALTHY, DEGRADED, OFFLINE

  batches         Batch[]            // Batches using this provider
  payments        Payment[]          // Payments processed
}
```

Updated `Batch` and `Payment` models reference provider:

```prisma
model Batch {
  providerId      String?
  provider        Provider?          // Which provider for this batch
  totalAmount     Decimal            // Total value
  processedAmount Decimal            // Successfully sent amount
  startedAt       DateTime?
  completedAt     DateTime?
}

model Payment {
  providerId      String?
  provider        Provider?          // Which provider sent this
  transactionId   String?            // Provider's transaction ID
  providerResponse Json?             // Provider-specific data
  lastStatusCheckAt DateTime?        // When we last checked status
}
```

---

## Data Flow: Batch Processing

### 1. Admin Creates Batch

```
User uploads CSV → System validates → Batch stored (DRAFT status)
```

### 2. Admin Selects Provider & Submits

```
Batch → Settings (choose Airtel Money / Mpamba / etc.) → Submit
       → Database: batch.providerId = "airtel-malawi"
```

### 3. System Processes Batch

```
PaymentService.processBatch(batchId)
  ↓
Get batch with its providerId
  ↓
Get provider from registry: providerRegistry.getProvider(batch.providerId)
  ↓
Convert items to NormalizedPaymentRequest[]
  ↓
provider.initiateBulkPayout(normalizedPayments, config)
  ↓
Provider returns NormalizedPaymentResponse[]
  ↓
System stores in Payment records (provider-agnostic fields)
  ↓
Batch status → COMPLETED
```

### 4. Reconciliation (Provider-Agnostic)

```
ReconciliationService loops through payments:
  for payment in batch.payments:
    provider = registry.getProvider(payment.providerId)
    status = provider.refreshStatus([payment.transactionId])
    Update payment record with new status
```

**Key insight**: Reconciliation doesn't care which provider. It works the same regardless.

---

## Settings → Providers UI

### Admin Interface Features

```
┌─ Settings
│  └─ Providers
│     ├─ List all providers
│     │  ├─ Provider name & type
│     │  ├─ Health status (✓ Healthy / ⚠ Degraded / ✗ Offline)
│     │  ├─ Enable/Disable toggle
│     │  └─ Set as Default button
│     │
│     └─ Add New Provider
│        ├─ Select type (dropdown)
│        ├─ Name
│        ├─ API URL
│        ├─ API Key (encrypted)
│        ├─ Merchant ID
│        ├─ Webhook URL (optional)
│        ├─ Test Credentials button
│        └─ Save Provider button
```

### Flow: Adding a Provider

1. Admin clicks "Add Provider"
2. Selects provider type (Airtel Money, Mpamba, Bank Agg, etc.)
3. Enters credentials (API key, merchant ID, webhook secret)
4. Clicks "Test Credentials"
   - System calls `provider.validateCredentials()`
   - Shows ✓ valid or ✗ invalid
5. Clicks "Save"
   - Creates Provider record in database
   - Provider initialization service loads it on next startup
   - Provider automatically available in batch creation

---

## Batch Creation: Provider Selection

### Before (Hardcoded)

```
User submits batch → Always goes to Airtel Money
```

### After (Provider-Agnostic)

```
User uploads CSV
  ↓
System shows dropdown: "Which provider?"
  - Airtel Money (Malawi)
  - TNM Mpamba (Tanzania)
  - Bank Aggregator
  - USSD Gateway
  (Only enabled providers shown)
  ↓
User selects provider
  ↓
Batch stored with batch.providerId reference
```

---

## Key Design Principles

### 1. Provider Separation

- Core logic never hardcodes provider details
- Provider-specific code isolated in modules
- Easy to add/remove providers without touching core

### 2. Normalized Data

- Core platform uses normalized `PaymentStatus` enum:
  - PENDING, PROCESSING, SUCCESS, FAILED, REJECTED, CANCELLED, UNKNOWN
- Providers map their status → normalized status
- Reconciliation, reporting, analytics use normalized data

### 3. Pluggable Architecture

- Providers loaded dynamically from database
- Disabled providers don't load
- Settings UI controls which providers are active
- No code changes needed to enable a provider

### 4. Provider Interface is Contract

- All providers implement same methods
- Core platform doesn't know provider details
- Easy to test each provider independently
- Easy to swap providers

### 5. Secure Credential Storage

- Provider credentials stored encrypted in `Provider.credentials` JSON
- Never logged or exposed in API responses
- Each provider has secure webhook secret
- Webhook signatures always validated

---

## Migration Path: AMR → MMR

### Phase 1: ✅ Complete (Today)

- [x] Rename AMR → MMR across docs, branding, env files
- [x] Create provider interface contract
- [x] Refactor Airtel into provider module
- [x] Update database schema
- [x] Build Settings → Providers UI
- [x] Create implementation guide for future providers

### Phase 2: Multi-Provider Support (Next)

- [ ] Implement TNM Mpamba provider (Tanzania)
- [ ] Migrate test data to use provider registry
- [ ] Add provider selection in batch creation UI
- [ ] Test multi-provider batches

### Phase 3: Regional Expansion (Future)

- [ ] Add bank aggregator (Kenya, Zambia, etc.)
- [ ] Add USSD gateway (fallback for feature phones)
- [ ] Multi-provider batches (split payout across providers)
- [ ] Provider-specific features (scheduled payout, etc.)

### Phase 4: Advanced Features (Long-term)

- [ ] Provider analytics (success rates, latency, cost)
- [ ] Automatic provider failover
- [ ] Provider comparison & recommendations
- [ ] White-label support (resell to other platforms)

---

## Business Impact

### Market Position

| Aspect          | Before (AMR)         | After (MMR)             |
| --------------- | -------------------- | ----------------------- |
| **Providers**   | Airtel only          | Any mobile money        |
| **Countries**   | Malawi               | Africa-wide             |
| **Scalability** | Single provider risk | Multiple options        |
| **Revenue**     | Per-transaction      | Per-provider licensing  |
| **Positioning** | "Airtel tool"        | "Mobile money platform" |

### Revenue Model

- **Tier 1**: Free (1 provider, limited features)
- **Tier 2**: Professional ($50/month, 3 providers, advanced reporting)
- **Tier 3**: Enterprise (custom pricing, unlimited providers, API access)

### Target Markets

- **Malawi**: Airtel Money (via MMR)
- **Tanzania**: Airtel, TNM Mpamba, banks
- **Kenya**: M-Pesa, Airtel, bank aggregators
- **Zambia**: Zamtel, banks, USSD gateways
- **Pan-Africa**: Multi-provider coverage

---

## Technical Stack

### Backend

- Node.js + Express + TypeScript
- Prisma ORM with PostgreSQL
- Provider modules (pluggable)
- Centralized provider registry

### Frontend

- React + TypeScript
- Settings → Providers management UI
- Batch creation with provider selection
- Real-time health monitoring

### Infrastructure

- Docker + docker-compose
- Environment-based provider config
- Webhook handlers for all providers

---

## API Changes

### New Endpoints

```
# Provider Management (Admin)
POST   /api/admin/providers              Create provider
GET    /api/admin/providers              List providers
GET    /api/admin/providers/{id}         Get details
PATCH  /api/admin/providers/{id}         Update (enable/disable)
DELETE /api/admin/providers/{id}         Delete
POST   /api/admin/providers/{id}/test    Test credentials
GET    /api/admin/providers/health       Get health statuses

# Webhooks (Provider Callbacks)
POST   /api/webhooks/providers/{providerId}  Handle webhook
```

### Updated Endpoints

```
POST   /api/batches                      Now requires providerId
POST   /api/batches/{id}/process         Uses batch's provider
GET    /api/payments                     Can filter by providerId
```

---

## Testing Strategy

### Unit Tests

- Test each provider independently
- Mock API responses
- Validate status mapping
- Test webhook signature validation

### Integration Tests

- Create batch → assign provider → process → verify payment records
- Test provider initialization
- Test credential validation
- Test health monitoring

### E2E Tests

- Admin adds provider in Settings UI
- Create batch and select provider
- Submit test payment
- Verify payment appears correctly
- Test webhook handling

---

## Documentation

### For Developers

- **Provider Interface**: `/backend/src/types/provider.types.ts`
- **Reference Implementation**: `/backend/src/providers/airtel/`
- **Implementation Guide**: `MMR_PROVIDERS_IMPLEMENTATION_GUIDE.md` (this file)

### For Admins

- **Settings UI**: Manage providers visually
- **Health Monitoring**: View provider status
- **Test Credentials**: Verify connectivity before use

### For Users

- **Batch Creation**: Select provider for payout
- **Reports**: See which provider processed payments
- **Reconciliation**: Status updates from provider

---

## Deployment Checklist

- [ ] Run `prisma migrate dev` to create Provider table
- [ ] Update environment variables (provider credentials)
- [ ] Initialize default provider (Airtel Money)
- [ ] Update frontend routes to include SettingsProviders page
- [ ] Add SettingsProviders to sidebar/navigation
- [ ] Test provider credential validation
- [ ] Test batch processing with provider
- [ ] Document admin procedures for adding providers
- [ ] Train admins on Settings → Providers UI

---

## Questions & Support

### Common Questions

**Q: Why provider-agnostic?**
A: Reduces vendor lock-in, enables regional expansion, future-proof.

**Q: Can a batch use multiple providers?**
A: Phase 2 feature. Currently one provider per batch.

**Q: What if a provider goes offline?**
A: Fallback to another provider (future), or queue batch until online.

**Q: How are credentials secured?**
A: Encrypted in database, never logged, validated on every init.

**Q: Can I disable a provider mid-batch?**
A: Yes. Ongoing payments continue; new batches use another provider.

---

## Success Metrics

- ✅ Provider-agnostic core
- ✅ Settings UI for provider management
- ✅ Database schema ready for multiple providers
- ✅ Reference implementation (Airtel)
- ✅ Implementation guide for future providers
- ✅ Comprehensive documentation

**Next milestone**: Implement second provider (TNM Mpamba) to validate architecture.

---

## Appendix: File Structure

```
/backend/
├── src/
│   ├── types/
│   │   └── provider.types.ts          # Interface definitions
│   ├── services/
│   │   ├── provider-registry.service.ts         # Central hub
│   │   ├── provider-initialization.service.ts   # Loading & setup
│   │   ├── payment-service-new.ts     # Uses provider registry
│   │   ├── reconciliation-service.ts  # Provider-agnostic
│   │   └── report-service.ts          # Works with any provider
│   ├── providers/
│   │   ├── airtel/
│   │   │   ├── index.ts
│   │   │   └── airtel-money.provider.ts
│   │   ├── mpamba/
│   │   │   ├── index.ts
│   │   │   └── tnm-mpamba.provider.ts
│   │   └── bank-aggregator/
│   │       ├── index.ts
│   │       └── bank-aggregator.provider.ts
│   ├── routes/
│   │   └── admin-provider-routes.ts   # Provider management APIs
│   └── middleware/
│       └── webhook-handler.ts         # Provider webhooks
│
├── prisma/
│   └── schema.prisma                  # Updated with Provider model
│
└── tests/
    ├── providers/
    │   ├── airtel.provider.test.ts
    │   ├── mpamba.provider.test.ts
    │   └── ...
    └── provider-registry.test.ts

/frontend/
├── src/
│   ├── pages/
│   │   ├── SettingsProviders.tsx       # Provider management UI
│   │   └── CreateBatchPage.tsx         # Updated for provider selection
│   ├── components/
│   │   ├── Sidebar.tsx                 # Optional: show providers
│   │   └── ...
│   └── services/
│       └── api-client.ts               # New provider endpoints

MMR_PROVIDERS_IMPLEMENTATION_GUIDE.md   # How to add providers
```

---

**Status**: Ready for multi-provider expansion. 🚀
