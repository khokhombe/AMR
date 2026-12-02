# Phase 3 Kickoff: UI Integration & Backend Service Integration

**Start Date**: January 18, 2026  
**Phase**: UI Integration & Real Backend Integration  
**Status**: 🟢 READY TO BEGIN  
**Estimated Duration**: 120-150 minutes

---

## Executive Summary

Phase 3 focuses on integrating the 7 production backend services into the frontend UI. All services have been validated in Phase 2. Now we build the components to display their data and interact with them.

### Current State

- ✅ Backend: All 7 services running and tested
- ✅ Database: PostgreSQL seeded with test data
- ✅ Frontend: Core pages and layout exist
- ✅ Infrastructure: Docker, dev servers, authentication working
- 🔧 Task: Add real data integration to existing pages

---

## Phase 3 Deliverables

### 1. Fraud Alerts Dashboard Component

**File**: `frontend/src/components/FraudAlertsWidget.tsx`  
**Purpose**: Display real-time fraud detection alerts  
**Integration**: Calls `/api/payments/check-fraud` endpoint

```tsx
- Display high-risk payments
- Show fraud risk scores (0-100)
- Red alert for blocked payments
- Yellow warning for suspicious
- Real-time updates
```

**Estimated Time**: 30 minutes

---

### 2. Circuit Breaker Status Widget

**File**: `frontend/src/components/CircuitBreakerStatus.tsx`  
**Purpose**: Show provider availability and failover status  
**Integration**: Calls `/api/admin/providers/:id/circuit-breaker` endpoint

```tsx
- Display provider state (CLOSED/OPEN/HALF_OPEN)
- Show success/failure counts
- Color coding: Green (CLOSED), Red (OPEN), Yellow (HALF_OPEN)
- Manual reset button for admins
```

**Estimated Time**: 25 minutes

---

### 3. Audit Log Viewer Component

**File**: `frontend/src/components/AuditLogViewer.tsx`  
**Purpose**: Display transaction audit trail  
**Integration**: Calls `/api/admin/audit-logs` endpoint

```tsx
- Show all transactions with timestamps
- Filter by type (PAYMENT, FRAUD_DETECTION, etc.)
- Filter by date range
- Export audit trail
- Show user who performed action
- Compliance-ready display
```

**Estimated Time**: 40 minutes

---

### 4. Reconciliation Queue Component

**File**: `frontend/src/components/ReconciliationQueue.tsx`  
**Purpose**: Manage pending payment reconciliation  
**Integration**: Calls reconciliation service endpoints

```tsx
- List pending payments (PENDING status)
- Show confirmed matches
- Display unmatched payments
- Manual reconciliation workflow
- Batch reconciliation actions
- Status indicators
```

**Estimated Time**: 35 minutes

---

### 5. Provider Health Monitor

**File**: `frontend/src/components/ProviderHealthMonitor.tsx`  
**Purpose**: Real-time provider status display  
**Integration**: Calls `/api/admin/providers` endpoint

```tsx
- Show each provider status (HEALTHY, DEGRADED, OFFLINE)
- Display last health check time
- Uptime percentage
- Request success rate
- Manual health check button
```

**Estimated Time**: 20 minutes

---

### 6. Real-time Payment Metrics Dashboard

**File**: `frontend/src/components/PaymentMetricsDashboard.tsx`  
**Purpose**: Show live payment processing metrics  
**Integration**: Calls `/api/analytics` and payment endpoints

```tsx
- Total payments processed today
- Total amount
- Success rate %
- Average processing time
- Fraud detection rate
- Provider distribution
```

**Estimated Time**: 25 minutes

---

## Architecture Integration Points

### Backend Services to Integrate

| Service         | Endpoint                                       | Frontend Component      | Data Used                     |
| --------------- | ---------------------------------------------- | ----------------------- | ----------------------------- |
| Fraud Detection | `POST /api/payments/check-fraud`               | FraudAlertsWidget       | riskScore, isFraud, flags     |
| Circuit Breaker | `GET /api/admin/providers/:id/circuit-breaker` | CircuitBreakerStatus    | state, canRequest, metrics    |
| Audit Logging   | `GET /api/admin/audit-logs`                    | AuditLogViewer          | logs, timestamps, user, type  |
| Reconciliation  | Reconciliation endpoints                       | ReconciliationQueue     | status, payments, matches     |
| Payment Service | `GET /api/admin/providers`                     | ProviderHealthMonitor   | healthStatus, lastHealthCheck |
| Analytics       | `/api/analytics`                               | PaymentMetricsDashboard | metrics, trends, rates        |
| Error Handler   | All endpoints                                  | Global error handling   | status codes, messages        |

---

## Development Workflow

### Step 1: API Service Layer

Create typed API client methods for each service

**File**: `frontend/src/services/api-client.ts` (enhance existing)

```typescript
// Add these methods
-checkPaymentFraud() -
  getCircuitBreakerStatus() -
  getAuditLogs() -
  getReconciliationQueue() -
  getProviderHealth() -
  getPaymentMetrics();
```

**Time**: 20 minutes

---

### Step 2: Build Components (in order)

1. FraudAlertsWidget (30 min)
2. CircuitBreakerStatus (25 min)
3. AuditLogViewer (40 min)
4. ReconciliationQueue (35 min)
5. ProviderHealthMonitor (20 min)
6. PaymentMetricsDashboard (25 min)

**Total**: 175 minutes

---

### Step 3: Integrate into Pages

- Add FraudAlertsWidget to Dashboard
- Add CircuitBreakerStatus to Dashboard & AdminPage
- Add AuditLogViewer to AuditLogs page
- Add ReconciliationQueue to ReconciliationPage
- Add ProviderHealthMonitor to ProvidersPage
- Add PaymentMetricsDashboard to AnalyticsDashboard

**Time**: 30 minutes

---

### Step 4: Test & Validation

- Run frontend dev server
- Verify API calls work
- Check error handling
- Test with real data
- Manual QA

**Time**: 20 minutes

---

## Detailed Task Breakdown

### Task 1: Enhance API Client

**File**: `frontend/src/services/api-client.ts`

```typescript
// Add typed methods for Phase 3 services

interface FraudCheckRequest {
  amount: number;
  phone: string;
  provider: string;
}

interface FraudCheckResponse {
  riskScore: number;
  isFraud: boolean;
  flags: string[];
  message: string;
}

// Methods to add:
export const checkPaymentFraud = (req: FraudCheckRequest) => {
  return api.post<FraudCheckResponse>("/payments/check-fraud", req);
};

export const getCircuitBreakerStatus = (providerId: string) => {
  return api.get(`/admin/providers/${providerId}/circuit-breaker`);
};

export const getAuditLogs = (filters?: AuditLogFilters) => {
  return api.get("/admin/audit-logs", { params: filters });
};

// ... more methods
```

---

### Task 2: Fraud Alerts Widget

**Component**: `FraudAlertsWidget.tsx`

Features:

- Real-time fraud alerts
- Risk score indicator
- Red/yellow/green status
- Click to view details
- Auto-refresh every 10 seconds

```tsx
const FraudAlertsWidget: React.FC = () => {
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchAlerts = async () => {
      // Fetch recent fraud detections
      // Display in card format
      // Color code by risk level
    };

    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-lg font-bold flex items-center gap-2">
        <AlertCircle className="w-5 h-5 text-red-600" />
        Fraud Alerts
      </h3>
      {/* Display alerts */}
    </div>
  );
};
```

---

### Task 3: Circuit Breaker Status

**Component**: `CircuitBreakerStatus.tsx`

Features:

- Provider state indicator
- Success/failure counts
- Visual state representation
- Manual reset option

```tsx
const CircuitBreakerStatus: React.FC<{ providerId: string }> = ({
  providerId,
}) => {
  const [status, setStatus] = useState<CircuitBreakerState>();

  const stateColor = {
    CLOSED: "bg-green-100 text-green-800",
    OPEN: "bg-red-100 text-red-800",
    HALF_OPEN: "bg-yellow-100 text-yellow-800",
  };

  return (
    <div className="bg-white rounded-lg shadow p-4">
      {/* Display state with color */}
      {/* Show metrics */}
      {/* Reset button */}
    </div>
  );
};
```

---

### Task 4: Audit Log Viewer

**Component**: `AuditLogViewer.tsx`

Features:

- Table of audit logs
- Filters by type, date, user
- Pagination
- Export to CSV
- Timestamp formatting

```tsx
interface AuditLog {
  id: string;
  type: string;
  resource: string;
  action: string;
  userId: string;
  timestamp: string;
  changes?: Record<string, unknown>;
}

const AuditLogViewer: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filters, setFilters] = useState({
    type: "",
    startDate: "",
    endDate: "",
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      {/* Table of logs */}
      {/* Export button */}
    </div>
  );
};
```

---

### Task 5: Reconciliation Queue

**Component**: `ReconciliationQueue.tsx`

Features:

- List pending payments
- Status indicators
- Manual reconciliation
- Batch actions
- Match confirmation

```tsx
const ReconciliationQueue: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [status, setStatus] = useState<"PENDING" | "CONFIRMED" | "MATCHED">(
    "PENDING",
  );

  return (
    <div className="space-y-4">
      {/* Status tabs */}
      {/* Payment list */}
      {/* Batch actions */}
      {/* Details modal */}
    </div>
  );
};
```

---

### Task 6: Provider Health Monitor

**Component**: `ProviderHealthMonitor.tsx`

Features:

- Provider status cards
- Health check history
- Uptime percentage
- Success rate
- Manual health check trigger

```tsx
const ProviderHealthMonitor: React.FC = () => {
  const [providers, setProviders] = useState<Provider[]>([]);

  const healthColor = {
    HEALTHY: "bg-green-500",
    DEGRADED: "bg-yellow-500",
    OFFLINE: "bg-red-500",
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {/* Provider status cards */}
    </div>
  );
};
```

---

### Task 7: Payment Metrics Dashboard

**Component**: `PaymentMetricsDashboard.tsx`

Features:

- Key metrics cards
- Live updates
- Trend sparklines
- Today vs yesterday comparison

```tsx
const PaymentMetricsDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<Metrics>();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Metric cards with icons */}
      {/* Success rate chart */}
      {/* Fraud detection rate */}
      {/* Provider breakdown */}
    </div>
  );
};
```

---

## Implementation Sequence

### 🔵 Phase 3A: Foundation (API & Hooks)

1. Enhance `api-client.ts` with new methods
2. Create custom React hooks for data fetching
3. Add error handling and loading states
4. Set up data caching strategy

**Time**: 25 minutes

### 🟢 Phase 3B: Components (Build & Style)

5. Build FraudAlertsWidget
6. Build CircuitBreakerStatus
7. Build AuditLogViewer
8. Build ReconciliationQueue
9. Build ProviderHealthMonitor
10. Build PaymentMetricsDashboard

**Time**: 175 minutes

### 🟡 Phase 3C: Integration (Assemble)

11. Add components to Dashboard
12. Add components to relevant pages
13. Wire up data flow
14. Add real-time updates where applicable

**Time**: 30 minutes

### 🟣 Phase 3D: Quality (Test & Polish)

15. Manual testing with real backend
16. Verify all data loads correctly
17. Check error states and loading states
18. Performance optimization

**Time**: 20 minutes

---

## Success Criteria

✅ **All Phase 3 components built and functional**

- FraudAlertsWidget displays real fraud alerts
- CircuitBreakerStatus shows provider state
- AuditLogViewer shows all transactions
- ReconciliationQueue displays pending payments
- ProviderHealthMonitor shows provider health
- PaymentMetricsDashboard shows live metrics

✅ **Real backend integration working**

- All API calls connect to backend services
- Data displays correctly in UI
- Error handling works for failures
- Loading states shown during fetch
- Auto-refresh working where needed

✅ **User experience complete**

- Components styled consistently
- Icons used from Lucide
- Responsive design on all screens
- Proper loading states
- Error messages clear and helpful

---

## Known Constraints

⚠️ **Response Format Alignment**

- Some backend endpoints return slightly different field names than expected
- Solution: During component building, we'll map the actual backend response to our component props
- This is NOT a blocker — we just need to check actual response formats

✅ **Auth & Security**

- Authentication is already working
- Use existing auth token from store
- All endpoints require auth header
- Ready to integrate

---

## Next Steps

### Immediate

1. ✅ Read this document (done!)
2. 🔄 Review current component structure
3. 🔄 Check existing API client
4. 🔄 Plan component hierarchy

### Then Execute Phase 3 Tasks:

1. Enhance API client
2. Build components (6 total)
3. Integrate into pages
4. Test with real backend
5. Polish and optimize

---

## Rollback Plan

If any issues arise:

- All Phase 3 components are new files (safe to delete)
- Backend is unchanged and working
- Frontend existing pages still work
- Can roll back to Phase 2 state anytime

---

## Expected Outcome

By end of Phase 3:

- Dashboard shows real fraud alerts
- Admin sees circuit breaker status
- Audit logs are viewable
- Reconciliation queue is manageable
- Providers health is monitored
- Real-time metrics displayed
- Complete UI for production features ✅

---

**Ready to begin Phase 3?** ✅ YES

Next: Build API client enhancements and components
