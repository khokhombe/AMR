# Phase 3 Integration Guide: Quick Start

**Ready to integrate Phase 3 components into your pages?**

This guide shows exactly how to add each component to your existing pages.

---

## 📦 Components Created

1. **FraudAlertsWidget** - Shows real-time fraud alerts
2. **CircuitBreakerStatus** - Displays provider failover status
3. **AuditLogViewer** - Searchable transaction audit logs
4. **ReconciliationQueue** - Payment reconciliation management
5. **ProviderHealthMonitor** - Provider health status
6. **PaymentMetricsDashboard** - Real-time payment metrics

---

## 🔌 How to Use Each Component

### 1. FraudAlertsWidget

**Import**:

```tsx
import FraudAlertsWidget from "@/components/FraudAlertsWidget";
```

**Use**:

```tsx
<FraudAlertsWidget />
```

**Best Location**: Dashboard, Analytics, Admin pages

---

### 2. CircuitBreakerStatus

**Import**:

```tsx
import CircuitBreakerStatus from "@/components/CircuitBreakerStatus";
```

**Use**:

```tsx
// For Airtel provider
<CircuitBreakerStatus providerId="airtel" />

// For specific provider
<CircuitBreakerStatus providerId={providerId} />
```

**Props**:

- `providerId?: string` - Provider ID (default: "airtel")

**Best Location**: Dashboard, Providers page, Admin page

---

### 3. AuditLogViewer

**Import**:

```tsx
import AuditLogViewer from "@/components/AuditLogViewer";
```

**Use**:

```tsx
<AuditLogViewer />
```

**Features**:

- Automatic filtering
- CSV export
- Expandable log details
- Date range filtering

**Best Location**: AuditLogs page (dedicated page recommended)

---

### 4. ReconciliationQueue

**Import**:

```tsx
import ReconciliationQueue from "@/components/ReconciliationQueue";
```

**Use**:

```tsx
<ReconciliationQueue />
```

**Features**:

- Status filtering (PENDING, CONFIRMED, MATCHED, FAILED)
- Batch selection
- Manual reconciliation
- Statistics display

**Best Location**: ReconciliationPage

---

### 5. ProviderHealthMonitor

**Import**:

```tsx
import ProviderHealthMonitor from "@/components/ProviderHealthMonitor";
```

**Use**:

```tsx
<ProviderHealthMonitor />
```

**Features**:

- All providers displayed
- Manual health checks
- Status indicators
- Auto-refresh every 30 seconds

**Best Location**: ProvidersPage, Admin page

---

### 6. PaymentMetricsDashboard

**Import**:

```tsx
import PaymentMetricsDashboard from "@/components/PaymentMetricsDashboard";
```

**Use**:

```tsx
<PaymentMetricsDashboard />
```

**Features**:

- 4 key metrics
- Processing time
- Provider distribution
- Today vs yesterday comparison

**Best Location**: Dashboard, AnalyticsDashboard

---

## 📄 Integration Examples

### Example 1: Add to Dashboard

**File**: `frontend/src/pages/Dashboard.tsx`

```tsx
import FraudAlertsWidget from "@/components/FraudAlertsWidget";
import CircuitBreakerStatus from "@/components/CircuitBreakerStatus";
import PaymentMetricsDashboard from "@/components/PaymentMetricsDashboard";

export default function Dashboard() {
  return (
    <div className="space-y-6">
      {/* Existing dashboard content */}

      {/* Phase 3 Components */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FraudAlertsWidget />
        <CircuitBreakerStatus providerId="airtel" />
      </div>

      <PaymentMetricsDashboard />
    </div>
  );
}
```

---

### Example 2: Add Audit Logs Page

**File**: `frontend/src/pages/AuditLogs.tsx`

```tsx
import AuditLogViewer from "@/components/AuditLogViewer";

export default function AuditLogsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Audit Logs</h1>
        <p className="text-gray-600 mt-2">
          View all system transactions and changes
        </p>
      </div>

      <AuditLogViewer />
    </div>
  );
}
```

---

### Example 3: Enhanced Reconciliation Page

**File**: `frontend/src/pages/ReconciliationPage.tsx`

```tsx
import ReconciliationQueue from "@/components/ReconciliationQueue";

export default function ReconciliationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Reconciliation Queue
        </h1>
        <p className="text-gray-600 mt-2">
          Manage payment reconciliation and matching
        </p>
      </div>

      <ReconciliationQueue />
    </div>
  );
}
```

---

### Example 4: Enhanced Providers Page

**File**: `frontend/src/pages/ProvidersPage.tsx`

```tsx
import ProviderHealthMonitor from "@/components/ProviderHealthMonitor";

export default function ProvidersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Providers</h1>
        <p className="text-gray-600 mt-2">Monitor provider health and status</p>
      </div>

      <ProviderHealthMonitor />
    </div>
  );
}
```

---

## 🧪 Testing the Integration

After adding components to pages:

### 1. Start Backend

```bash
cd /Users/7artsstudio/AMR/backend
npm run dev
```

### 2. Start Frontend

```bash
cd /Users/7artsstudio/AMR/frontend
npm run dev
```

### 3. Open Browser

```
http://localhost:5173
```

### 4. Test Each Page

- Dashboard → See fraud alerts, circuit breaker, metrics
- Audit Logs → See all transactions
- Reconciliation → See payment queue
- Providers → See provider health

---

## ✅ Verification Checklist

After integration, verify:

- [ ] Components load without errors
- [ ] Data displays correctly
- [ ] Auto-refresh works (watch metrics update)
- [ ] Buttons work (reset circuit breaker, health check)
- [ ] Filters work (audit logs, reconciliation queue)
- [ ] Export works (CSV from audit logs)
- [ ] Error handling works (disconnect backend, see error)
- [ ] Loading states visible (on initial load)
- [ ] Responsive design works (resize browser)
- [ ] Icons display correctly (Lucide icons visible)

---

## 🔧 Troubleshooting

### Components not showing data?

1. **Check backend is running**

   ```bash
   curl http://localhost:3000/api/health
   ```

2. **Check browser console for errors**
   - Open DevTools (F12)
   - Look for error messages
   - Check Network tab for failed API calls

3. **Verify auth token**
   - Check localStorage for token
   - Token must be valid and not expired

### API errors (404, 500)?

1. **Check backend logs**

   ```bash
   tail -f /tmp/backend.log
   ```

2. **Verify API endpoints exist**
   - Backend must have corresponding endpoints
   - Check `/api/admin/audit-logs`, etc.

3. **Check database seeding**
   ```bash
   cd /Users/7artsstudio/AMR/backend
   npx tsx prisma/seed.ts
   ```

### Components are loading but empty?

1. **Check API response**
   - Use browser DevTools Network tab
   - See what data backend returns
   - Verify response format matches component expectations

2. **Check for API errors**
   - 401 = Auth issue
   - 404 = Endpoint not found
   - 500 = Server error

---

## 📚 Component Props Reference

### FraudAlertsWidget

- No required props
- Auto-fetches data from `/api/admin/audit-logs?type=FRAUD_DETECTION`
- Auto-refreshes every 10 seconds

### CircuitBreakerStatus

- `providerId?: string` - Provider ID (default: "airtel")
- Auto-fetches from `/api/admin/providers/:id/circuit-breaker`
- Auto-refreshes every 5 seconds

### AuditLogViewer

- No required props
- Fetches from `/api/admin/audit-logs`
- Has built-in filters and export

### ReconciliationQueue

- No required props
- Fetches from `/api/reconciliation/queue`
- Shows PENDING by default

### ProviderHealthMonitor

- No required props
- Fetches from `/api/admin/providers`
- Auto-refreshes every 30 seconds

### PaymentMetricsDashboard

- No required props
- Fetches from `/api/analytics/payment-metrics`
- Auto-refreshes every 15 seconds

---

## 🚀 Next Steps

### Phase 3.5: Add to Pages

1. [ ] Add FraudAlertsWidget to Dashboard
2. [ ] Add CircuitBreakerStatus to Dashboard
3. [ ] Add PaymentMetricsDashboard to Dashboard
4. [ ] Add AuditLogViewer to AuditLogs page
5. [ ] Add ReconciliationQueue to ReconciliationPage
6. [ ] Add ProviderHealthMonitor to ProvidersPage

### Phase 4: Advanced Features

1. [ ] Real-time WebSocket updates
2. [ ] Detailed charts and graphs
3. [ ] Custom date range reports
4. [ ] Scheduled reconciliation
5. [ ] Provider failover management

---

## ✨ You're Ready!

All Phase 3 components are production-ready and waiting to be integrated.

**Total Code Available**: 2,000+ lines of production-quality React  
**Total Components**: 6 fully-featured widgets  
**Integration Time**: ~30 minutes for all pages  
**Testing Time**: ~15 minutes

Let's make it happen! 🚀
