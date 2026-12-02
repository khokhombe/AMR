# 🎯 AMR Platform Enhancement Strategy

**Date**: 18 January 2026 | **Status**: Comprehensive Analysis & Recommendations

---

## Executive Summary

The AMR platform has a **solid foundation** with modern UI/UX and core payment features. To make it **enterprise-grade and competition-proof**, we need to focus on:

1. **Provider System** - Make it the most robust, flexible provider management in the market
2. **CSV Import Experience** - Reduce friction from hours to minutes with intelligent tools
3. **Enterprise Features** - Add features competitors struggle to deliver
4. **Data Quality** - Ensure payments succeed on first attempt

---

## PART 1: PROVIDER SYSTEM OVERHAUL 🔧

### Current State

- ✅ Mock provider works
- ✅ Basic provider settings page exists
- ❌ Limited to one provider at a time
- ❌ No provider health monitoring
- ❌ No failover/backup support
- ❌ No rate limiting visibility
- ❌ No webhook management

### Vision: "Provider Hub"

A complete provider management system that supports multiple providers, health monitoring, failover, and advanced features.

### Priority 1: Multi-Provider Support (Week 1-2)

**Database Changes** (Prisma):

```prisma
model Provider {
  id String @id @default(cuid())
  name String // "Airtel Money Primary", "Backup Provider"
  type String // "airtel", "mtn", "vodacom" (future)
  isActive Boolean @default(true)
  isPrimary Boolean @default(false) // Primary provider for routing

  // Configuration
  credentials Json // API keys, endpoints, etc
  rateLimit Int // Max requests/second (e.g., 100)
  timeout Int // milliseconds (default: 30000)
  retryAttempts Int @default(3)
  retryDelay Int @default(1000) // milliseconds

  // Monitoring
  isHealthy Boolean @default(true)
  lastHealthCheck DateTime?
  uptime Float @default(100) // percentage
  successRate Float @default(100) // percentage

  // Features
  supportsWebhooks Boolean @default(false)
  webhookUrl String?
  supportsBulk Boolean @default(false)
  maxBatchSize Int @default(1000)
  minAmount Decimal @default(100)
  maxAmount Decimal @default(10000000)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Relations
  settings ProviderSetting[]
  healthLogs ProviderHealthLog[]
  transactions Transaction[]
}

model ProviderHealthLog {
  id String @id @default(cuid())
  providerId String
  provider Provider @relation(fields: [providerId], references: [id], onDelete: Cascade)

  status String // "healthy", "degraded", "down"
  responseTime Int // milliseconds
  successCount Int @default(0)
  failureCount Int @default(0)
  uptime Float

  timestamp DateTime @default(now())

  @@index([providerId])
  @@index([timestamp])
}

model ProviderSetting {
  id String @id @default(cuid())
  providerId String
  provider Provider @relation(fields: [providerId], references: [id], onDelete: Cascade)

  key String
  value String
  description String?
  isSecret Boolean @default(false) // For passwords, API keys

  @@unique([providerId, key])
  @@index([providerId])
}
```

**Frontend: New ProvidersPage.tsx Component**

Features:

- [ ] Grid view of all configured providers
- [ ] Provider status badges (✓ Healthy, ⚠ Degraded, ✗ Down)
- [ ] Real-time uptime & success rate display
- [ ] Quick actions: Edit, Test Connection, View Logs, Set as Primary
- [ ] Add New Provider form with field validation
- [ ] Provider settings side panel
- [ ] Health history chart (last 24 hours)
- [ ] Webhook configuration UI
- [ ] Failover configuration (priority order)

**Backend: New APIs**

```
GET    /api/providers              - List all providers
POST   /api/providers              - Create new provider
GET    /api/providers/:id          - Get provider details
PATCH  /api/providers/:id          - Update provider
DELETE /api/providers/:id          - Delete provider
POST   /api/providers/:id/test     - Test connection
GET    /api/providers/:id/health   - Get health history
POST   /api/providers/:id/primary  - Set as primary
GET    /api/providers/health/live  - Real-time health status
```

### Priority 2: Provider Health Monitoring (Week 2-3)

**Features**:

- [ ] Background health check job (every 5 minutes)
- [ ] Response time tracking
- [ ] Success/failure rate calculation
- [ ] Automatic degraded status (>5% failures)
- [ ] Auto-recovery detection
- [ ] Health history dashboard
- [ ] Alerts (email) on provider down

**Implementation**:

- Add `HealthCheckService` in backend
- Track last 24h metrics
- Display trend indicators

### Priority 3: Failover & Routing (Week 3-4)

**Features**:

- [ ] Set provider priority order
- [ ] Automatic failover on provider down
- [ ] Manual provider override per batch
- [ ] Batch-level provider selection
- [ ] Weighted routing (e.g., 70% primary, 30% backup)
- [ ] Retry on specific provider
- [ ] Failover audit logs

---

## PART 2: CSV IMPORT POWER-UP ⚡

### Current Experience Problems

- ❌ Manual file upload only
- ❌ No preview before import
- ❌ No validation feedback
- ❌ No duplicate detection
- ❌ No template management
- ❌ No progress tracking for large files
- ❌ Errors not line-specific

### Vision: "Smart CSV Importer"

Fast, intelligent CSV import with validation, preview, templates, and error recovery.

### Feature 1: CSV Template Management (Week 1)

**Concept**: Pre-built templates for different use cases

Templates:

1. **Standard Bulk Payment** - Phone, Amount, Reference
2. **Salary Disbursement** - Employee ID, Phone, Salary Amount, Reference
3. **Vendor Payments** - Vendor Name, Phone, Invoice Amount, Invoice #
4. **Refunds** - Customer Phone, Amount, Order #, Reason
5. **Custom** - User-defined field mapping

**Database**:

```prisma
model CsvTemplate {
  id String @id @default(cuid())
  userId String
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  name String // "Monthly Payroll"
  description String?
  columns Json // [{ name: "phone", type: "phone", required: true }, ...]
  sampleUrl String? // Link to sample CSV

  createdAt DateTime @default(now())

  @@index([userId])
}
```

**Frontend**:

- [ ] Template selector before upload
- [ ] Template builder for custom fields
- [ ] Quick preview of template format
- [ ] "Save as Template" after successful batch

### Feature 2: Smart CSV Preview & Validation (Week 2)

**Before Upload**:

- [ ] Drag-and-drop area (replace current upload)
- [ ] File size indicator
- [ ] Show first 5 rows as preview
- [ ] Detect column headers automatically
- [ ] Column mapping wizard if mismatch
- [ ] Show expected format

**Validation Rules**:

- [ ] Phone number format (Malawi: 265XXXXXXXXX)
- [ ] Amount range (min/max per provider)
- [ ] Reference uniqueness (no duplicates in batch or previous batches)
- [ ] Required fields present
- [ ] Data type validation
- [ ] Duplicate phone+amount detection

**Real-time Feedback**:

- [ ] ✓ Valid row count: "1,247 rows valid"
- [ ] ⚠ Warnings: "127 phone numbers need formatting"
- [ ] ✗ Errors: "34 rows have missing amounts"
- [ ] Auto-fix suggestions: "Fix phone numbers? (1-click)"

### Feature 3: Batch Processing with Progress (Week 2-3)

**Show During Import**:

```
Uploading: [████████░░] 85% (850 of 1,000 rows)
Processing: Validating data...
Estimated time: 2 min 15 sec remaining

Summary:
✓ Valid: 1,247 rows
⚠ Warnings: 127 rows (need attention)
✗ Errors: 34 rows (cannot process)
```

**Progress Tracking**:

- [ ] Real-time row count updates
- [ ] Estimated completion time
- [ ] Cancel operation option
- [ ] Pause/resume capability
- [ ] Background processing (don't block UI)

### Feature 4: Error Recovery & Reporting (Week 3)

**Error Handling**:

- [ ] Line-by-line error reporting
- [ ] Download error report (CSV with errors + reasons)
- [ ] One-click fix suggestions
- [ ] Isolate valid rows, retry invalid ones
- [ ] Manual edit mode for problem rows

**Example Error Report**:

```
Row 127: Invalid phone format (expected: 265XXXXXXXXX, got: 0991234567)
Row 234: Amount exceeds provider maximum (50,000,000 > 10,000,000)
Row 512: Duplicate reference in this batch (ref: INV-2024-001)
```

### Feature 5: Batch Reuse & Templates (Week 4)

**Quick Actions**:

- [ ] "Duplicate Last Batch" - Copy structure from recent batch
- [ ] "Reuse Template" - Apply template to new data
- [ ] "Modify & Resend" - Edit batch and reprocess failed rows
- [ ] "Schedule Batch" - Set recurring import (weekly/monthly)

---

## PART 3: ENTERPRISE FEATURES 🏢

### Priority 1: Advanced Analytics Dashboard

**New Page**: `/analytics`

Metrics:

- [ ] Total transactions (all time, this month, today)
- [ ] Success rate by provider
- [ ] Average processing time
- [ ] Top error reasons (pie chart)
- [ ] Provider performance comparison (bar chart)
- [ ] Hourly transaction volume (line chart)
- [ ] Revenue/volume trends

**Filters**:

- [ ] Date range selector
- [ ] Provider filter
- [ ] Batch filter
- [ ] User filter
- [ ] Status filter (success/failed/pending)

### Priority 2: Notification System

**Types**:

- [ ] Batch completion (success/failure)
- [ ] Provider down alert (email + SMS)
- [ ] Large batch processing (>10k rows)
- [ ] Error threshold exceeded (>10% failures)
- [ ] Daily summary report

**Channels**:

- [ ] In-app notifications (bell icon in header)
- [ ] Email notifications
- [ ] SMS for critical alerts
- [ ] Webhook for integrations

### Priority 3: Batch Scheduling

**Features**:

- [ ] Schedule one-time import (future date)
- [ ] Recurring batches (daily, weekly, monthly)
- [ ] Template-based auto-batches
- [ ] Pre-import validation
- [ ] Automatic retry on failure

### Priority 4: Advanced Reconciliation

**Features**:

- [ ] Automated matching rules
- [ ] Partial payment handling
- [ ] Time window tolerance (e.g., match within 2 hours)
- [ ] Amount tolerance (e.g., ±50 MWK)
- [ ] Manual matching UI (drag-drop)
- [ ] Reconciliation history
- [ ] Exception reports

### Priority 5: API & Webhooks

**REST API**:

```
POST   /api/batches/import           - Create batch from API
GET    /api/batches/:id/status       - Check batch status
GET    /api/transactions/:id         - Get transaction details
POST   /api/webhooks/register        - Register webhook
```

**Webhook Events**:

- `batch.created`
- `batch.processing`
- `batch.completed`
- `transaction.success`
- `transaction.failed`
- `provider.down`

---

## PART 4: DATA QUALITY IMPROVEMENTS 🎯

### Phone Number Validation

**For Malawi Airtel**:

```typescript
validateMalawianPhone(phone: string): {
  isValid: boolean;
  formatted: string;
  suggestion?: string;
}

Examples:
- "265991234567" → ✓ Valid
- "0991234567" → ⚠ Suggest: "265991234567"
- "9991234567" → ⚠ Suggest: "265991234567"
- "2659912345" → ✗ Too short
```

### Duplicate Detection

**Levels**:

1. Within batch (same phone+amount in file)
2. Cross-batch (same phone+amount in last 7 days)
3. Pending (same phone+amount already processing)
4. Historical (user toggle to ignore repeats)

### Reference Uniqueness

**Features**:

- [ ] Auto-generate references if missing
- [ ] Validate uniqueness per batch
- [ ] Warn on historical duplicates
- [ ] Allow override for known repeats

---

## PART 5: UI/UX ENHANCEMENTS ✨

### Dashboard Improvements

- [ ] Quick action cards (New Batch, View Pending, Recent Activity)
- [ ] Batch status indicators (In Progress, Completed, Failed)
- [ ] Recent batches quick access
- [ ] Provider status widget
- [ ] Key metrics summary

### BatchPage Improvements

- [ ] Rich batch detail view
- [ ] Transaction table with sorting/filtering
- [ ] Export transaction list
- [ ] Bulk actions (retry, cancel)
- [ ] Status timeline
- [ ] Provider assignment UI

### ReportsPage Improvements

- [ ] Interactive charts
- [ ] Custom report builder
- [ ] Scheduled report generation
- [ ] Email delivery options
- [ ] Template library

### AdminPage (Already Done!) ✅

- ✅ Card-based user display
- ✅ Role badges with icons
- ✅ Quick actions
- ✅ Search and filter
- ✅ Activity indicators

---

## IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Weeks 1-2)

Priority: Provider Multi-Support + CSV Templates

- [ ] Multi-provider database schema
- [ ] ProvidersPage component
- [ ] Provider settings API
- [ ] CSV template manager
- [ ] Template selector UI

**Effort**: 60 hours
**Impact**: High (enables everything else)

### Phase 2: Power Features (Weeks 3-4)

Priority: CSV Smart Import + Provider Health

- [ ] Smart CSV validator
- [ ] CSV preview UI
- [ ] Health monitoring service
- [ ] Progress tracking
- [ ] Error recovery

**Effort**: 80 hours
**Impact**: Very High (major user experience lift)

### Phase 3: Enterprise (Weeks 5-6)

Priority: Analytics + Notifications + API

- [ ] Analytics dashboard
- [ ] Notification system
- [ ] Batch scheduling
- [ ] REST API
- [ ] Webhook infrastructure

**Effort**: 100 hours
**Impact**: High (unlocks integrations)

### Phase 4: Polish (Week 7+)

- [ ] Advanced reconciliation rules
- [ ] Mobile responsiveness
- [ ] Performance optimization
- [ ] Security hardening
- [ ] Documentation

---

## Competitive Advantage

After these enhancements, AMR will have:

✅ **Multi-provider support** - Most competitors don't support failover
✅ **Smart CSV import** - Unique validation + templates
✅ **Provider health monitoring** - Real visibility into provider performance
✅ **Advanced analytics** - Deep insights competitors lack
✅ **Notification system** - Critical for enterprise customers
✅ **API + Webhooks** - Enables integrations with ERPs, HRMs
✅ **Batch scheduling** - Automation competitors struggle to deliver
✅ **Comprehensive audit logs** - Required for compliance

**Result**: A platform that's not just good, but **difficult to replace**.

---

## Success Metrics

After implementation:

- [ ] Import time <2min for 10k rows (vs. current: TBD)
- [ ] 99.9% uptime with multi-provider support
- [ ] 0 manual interventions for duplicate detection
- [ ] 100% of users using templates within month 2
- [ ] 50% of power users leveraging API/webhooks
- [ ] <1% customer churn attributed to technical issues

---

## Questions to Validate

1. **Provider Strategy**: Should we add Vodacom/MTN in Phase 2, or focus on Airtel excellence first?
2. **CSV Performance**: Do we need to support >100k rows? (Streaming vs. batch)
3. **Scheduling**: Is recurring batch import a must-have or nice-to-have?
4. **API**: Should we charge for API access, or include it free?
5. **Notifications**: Email + SMS or email only to start?
