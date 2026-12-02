# 🚀 PHASE 1: SYSTEMATIC FEATURE IMPLEMENTATION PLAN

**Status**: Architecture & Implementation  
**Features**: Subscription & Billing + Analytics + 2FA  
**Timeline**: This session

---

## 📐 ARCHITECTURE OVERVIEW

### Feature 1: Subscription & Billing Module

**Database Schema Additions**:

```prisma
model Organization {
  id String @id @default(cuid())
  name String
  slug String @unique
  plan SubscriptionPlan
  status SubscriptionStatus
  usageMonthly Int @default(0) // transactions this month
  usageLimit Int // max transactions for plan
  stripeCustomerId String?
  stripeSubscriptionId String?
  currentPeriodEnd DateTime?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  users User[]
  invoices Invoice[]
  usageRecords UsageRecord[]
}

enum SubscriptionPlan {
  FREE
  PROFESSIONAL
  ENTERPRISE
}

enum SubscriptionStatus {
  ACTIVE
  PAST_DUE
  CANCELED
  TRIALING
}

model Invoice {
  id String @id @default(cuid())
  organizationId String
  organization Organization @relation(fields: [organizationId], references: [id])
  stripeInvoiceId String?
  amount Decimal
  status InvoiceStatus
  paidAt DateTime?
  dueDate DateTime
  createdAt DateTime @default(now())
}

model UsageRecord {
  id String @id @default(cuid())
  organizationId String
  organization Organization @relation(fields: [organizationId], references: [id])
  year Int
  month Int
  transactionCount Int
  createdAt DateTime @default(now())
}
```

**Backend Services**:

- `subscription-service.ts` - Plan management, Stripe integration
- `billing-service.ts` - Invoice generation, payment processing
- `usage-service.ts` - Track transactions per organization
- `stripe-webhook-handler.ts` - Handle Stripe events

**Backend Routes**:

- `POST /api/subscriptions/checkout` - Initiate Stripe checkout
- `GET /api/subscriptions/current` - Get current subscription
- `POST /api/subscriptions/cancel` - Cancel subscription
- `GET /api/invoices` - List invoices
- `GET /api/usage` - Current usage metrics

**Frontend Pages**:

- `PricingPage.tsx` - Show pricing tiers
- `BillingPage.tsx` - Manage subscription, view invoices
- `InvoiceDetailPage.tsx` - View invoice details

---

### Feature 2: Advanced Analytics Dashboard

**Database Schema Additions** (aggregation tables):

```prisma
model DailyMetrics {
  id String @id @default(cuid())
  date DateTime
  totalPayments Int
  totalAmount Decimal
  successRate Decimal
  failureCount Int
  reconciliationRate Decimal
  createdAt DateTime @default(now())
}

model PaymentAnalytics {
  id String @id @default(cuid())
  period String // "daily", "weekly", "monthly"
  startDate DateTime
  endDate DateTime
  totalTransactions Int
  successfulTransactions Int
  failedTransactions Int
  totalAmountProcessed Decimal
  averageTransactionTime Int // minutes
  fraudDetectionScore Decimal
}
```

**Backend Services**:

- `analytics-service.ts` - Calculate metrics, trends
- `fraud-detection-service.ts` - Pattern analysis
- `export-service.ts` - Export reports

**Backend Routes**:

- `GET /api/analytics/dashboard` - Overall metrics
- `GET /api/analytics/trends?period=monthly` - Trends over time
- `GET /api/analytics/success-rate` - Success rates
- `GET /api/analytics/fraud-alerts` - Potential fraud patterns
- `POST /api/analytics/export` - Export data

**Frontend Pages**:

- Enhanced `AnalyticsDashboard.tsx` - Charts, KPIs
- `TrendAnalysisPage.tsx` - Historical trends
- `FraudDetectionPage.tsx` - Risk alerts
- `ExportPage.tsx` - Download reports

---

### Feature 3: Two-Factor Authentication (2FA)

**Database Schema Additions**:

```prisma
model TwoFactorAuth {
  id String @id @default(cuid())
  userId String @unique
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  secret String // TOTP secret (encrypted)
  method TwoFactorMethod
  isEnabled Boolean @default(false)
  backupCodes String[] // JSON array of backup codes
  verifiedAt DateTime?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

enum TwoFactorMethod {
  EMAIL_OTP
  AUTHENTICATOR_APP
  SMS_OTP
}

model LoginAttempt {
  id String @id @default(cuid())
  userId String
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  ipAddress String
  userAgent String
  success Boolean
  failureReason String?
  createdAt DateTime @default(now())
}
```

**Backend Services**:

- `two-factor-service.ts` - OTP generation, verification
- `email-service.ts` - Send OTP emails
- `login-service.ts` - 2FA during login
- `authenticator-service.ts` - TOTP support

**Backend Routes**:

- `POST /api/auth/2fa/setup` - Initialize 2FA
- `POST /api/auth/2fa/verify` - Verify setup
- `POST /api/auth/2fa/disable` - Disable 2FA
- `POST /api/auth/login/request-otp` - Request OTP
- `POST /api/auth/login/verify-otp` - Verify OTP on login
- `GET /api/auth/2fa/backup-codes` - Get backup codes

**Frontend Pages**:

- `TwoFactorSetupPage.tsx` - Enable/disable 2FA
- Updated `LoginPage.tsx` - OTP verification step
- `BackupCodesPage.tsx` - Download/view backup codes

---

## 🛠️ IMPLEMENTATION ORDER

### Phase 1A: Subscription & Billing (Days 1-3)

1. Create Prisma migration for Organization, Invoice, UsageRecord models
2. Implement subscription-service.ts
3. Implement billing-service.ts
4. Implement usage tracking middleware
5. Create Stripe webhook handler
6. Build backend routes
7. Create frontend pages (Pricing, Billing)
8. Integrate Stripe checkout

### Phase 1B: Advanced Analytics (Days 4-5)

1. Create Prisma migration for DailyMetrics, PaymentAnalytics
2. Implement analytics-service.ts
3. Implement fraud-detection-service.ts
4. Create analytics aggregation job
5. Build backend routes
6. Create frontend pages (Dashboard enhancements)
7. Add charts & visualizations (recharts library)

### Phase 1C: 2FA Security (Days 6-7)

1. Create Prisma migration for TwoFactorAuth, LoginAttempt models
2. Implement two-factor-service.ts
3. Implement email-service.ts
4. Update login flow in auth-service.ts
5. Create authentication-service for TOTP
6. Build backend routes
7. Create frontend pages (2FA setup)
8. Update LoginPage with OTP flow

---

## 📦 DEPENDENCIES TO ADD

**Backend**:

```bash
npm install stripe dotenv-safe nodemailer qrcode speakeasy
npm install --save-dev @types/nodemailer @types/qrcode @types/speakeasy
```

**Frontend**:

```bash
npm install recharts stripe lucide-react
```

---

## 🎯 DATABASE MIGRATIONS STRATEGY

**Migration 1**: Add Organization model
**Migration 2**: Add Subscription & Billing tables
**Migration 3**: Add Analytics tables
**Migration 4**: Add 2FA tables
**Migration 5**: Update User model for organization reference

---

## 🧪 Testing Strategy

**Backend Tests**:

- Unit tests for each service
- Integration tests for API routes
- Stripe webhook mock tests
- OTP generation & verification tests

**Frontend Tests**:

- Component tests for new pages
- Integration tests for checkout flow
- 2FA setup flow tests
- Analytics dashboard rendering tests

---

## 📋 SUCCESS CRITERIA

**Billing**:

- ✅ Users can select plan
- ✅ Stripe checkout works
- ✅ Invoices generate correctly
- ✅ Usage limits enforced

**Analytics**:

- ✅ Dashboard shows correct metrics
- ✅ Trends calculate accurately
- ✅ Charts render smoothly
- ✅ Export functionality works

**2FA**:

- ✅ Users can enable 2FA
- ✅ OTP emails send correctly
- ✅ Login flow enforces 2FA
- ✅ Backup codes work

---

## 🚨 Critical Implementation Notes

1. **Organization Model**: User must belong to organization (add foreign key migration)
2. **Stripe Integration**: Use environment variables for API keys
3. **Usage Tracking**: Increment counter on each batch completion
4. **OTP Security**: Hash OTP codes in database, use short expiry (5-10 min)
5. **Email Service**: Set up SMTP configuration in .env
6. **Fraud Detection**: Start simple (success rate drop, velocity check)
7. **Backward Compatibility**: Existing users get FREE tier automatically

---

**Ready to start building? Should we begin with Feature 1, 2, or 3?**
