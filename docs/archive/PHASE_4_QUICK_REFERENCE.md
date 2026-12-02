# Phase 4 Quick Reference - Frontend Components

## Component Locations & Routes

| Component     | File                         | Route         | Role                   |
| ------------- | ---------------------------- | ------------- | ---------------------- |
| CSV Importer  | `CsvImporterPage.tsx`        | `/csv-import` | ADMIN, FINANCE         |
| Providers     | `ProvidersPage.tsx`          | `/providers`  | ADMIN, FINANCE         |
| Analytics     | `AnalyticsDashboardPage.tsx` | `/analytics`  | ADMIN, FINANCE, VIEWER |
| Schedules     | `ScheduleManagerPage.tsx`    | `/schedules`  | ADMIN, FINANCE         |
| Webhooks      | `WebhookManagerPage.tsx`     | `/webhooks`   | ADMIN                  |
| Notifications | `NotificationsPanel.tsx`     | (Header)      | All                    |

---

## CSV Importer

**Upload & Validate CSV Files**

### Key Endpoints

```
POST /api/csv/validate
POST /api/csv/validate-with-fixes
```

### States

```typescript
csvContent: string;
validationResult: ValidationResult;
step: "upload" | "preview" | "review";
loading: boolean;
error: string | null;
```

### Validation Response

```json
{
  "valid": boolean,
  "totalRows": 100,
  "validRows": 95,
  "errorRows": 5,
  "errors": [
    {
      "lineNumber": 10,
      "field": "phone",
      "value": "invalid",
      "issue": "Invalid phone format",
      "suggestion": "Use +265xxx format",
      "severity": "error",
      "fixable": true
    }
  ],
  "statistics": {
    "totalAmount": 5000000,
    "recipientCount": 95,
    "batchSize": 100,
    "estimatedDuration": "2 hours"
  }
}
```

---

## Providers Management

**View & Manage Payment Providers**

### Key Endpoints

```
GET /api/admin/providers
GET /api/admin/providers/:id/stats
POST /api/admin/providers
PATCH /api/admin/providers/:id
DELETE /api/admin/providers/:id
```

### Provider Data

```typescript
interface Provider {
  id: string;
  name: string;
  type: string;
  config: Record<string, any>;
  isActive: boolean;
  healthStatus: "HEALTHY" | "DEGRADED" | "DOWN";
  lastHealthCheck: string;
}
```

### Stats Response

```json
{
  "successRate": 98.5,
  "transactionCount": 1250,
  "totalVolume": 2500000,
  "failureCount": 18,
  "lastCheck": "2025-01-18T10:30:00Z"
}
```

---

## Analytics Dashboard

**Real-time Metrics & Charts**

### Key Endpoint

```
GET /api/analytics/dashboard?range=7d|30d|90d
```

### Metrics Response

```json
{
  "metrics": {
    "totalPayments": 5000,
    "successfulPayments": 4925,
    "failedPayments": 75,
    "totalAmount": 25000000,
    "successRate": 98.5,
    "averageTransactionSize": 5000
  },
  "paymentsTrend": [{ "name": "Mon", "value": 500 }],
  "providerComparison": [
    { "name": "Provider A", "successRate": 99.2, "transactionCount": 2000 }
  ],
  "hourlyBreakdown": [{ "name": "00:00", "value": 150 }],
  "errorBreakdown": [{ "name": "Network Error", "value": 45 }],
  "topRecipients": [
    {
      "name": "John Doe",
      "paymentCount": 50,
      "totalAmount": 250000,
      "successRate": 98
    }
  ]
}
```

---

## Batch Schedules

**Automate CSV Imports**

### Key Endpoints

```
GET /api/schedules
POST /api/schedules
PATCH /api/schedules/:id
DELETE /api/schedules/:id
```

### Schedule Data

```typescript
interface Schedule {
  id: string;
  name: string;
  frequency: "hourly" | "daily" | "weekly" | "monthly";
  time: string; // "HH:mm" format
  csvTemplateId: string;
  importUrl: string;
  isActive: boolean;
  lastRun?: string;
  nextRun?: string;
  createdAt: string;
}
```

### Create/Update Payload

```json
{
  "name": "Daily Bulk Payments",
  "frequency": "daily",
  "time": "09:00",
  "csvTemplateId": "standard",
  "importUrl": "https://example.com/payments.csv"
}
```

---

## Webhooks

**Event-driven Integration**

### Key Endpoints

```
GET /api/webhooks
POST /api/webhooks
PATCH /api/webhooks/:id
DELETE /api/webhooks/:id
GET /api/webhooks/:id/deliveries
POST /api/webhooks/:id/test
POST /api/webhooks/:id/secret
```

### Webhook Data

```typescript
interface Webhook {
  id: string;
  endpoint: string;
  events: string[];
  isActive: boolean;
  secret: string;
  lastDeliveryAt?: string;
  deliveryStatus: "success" | "failed" | "pending" | "never";
  createdAt: string;
}
```

### Webhook Events (8 types)

```
batch.created
batch.processing
batch.completed
batch.failed
payment.success
payment.failed
payment.pending
provider.health_check
```

### Webhook Payload Example

```json
{
  "id": "evt_123",
  "type": "batch.completed",
  "timestamp": "2025-01-18T10:30:00Z",
  "data": {
    "batchId": "batch_456",
    "totalPayments": 100,
    "successfulPayments": 98,
    "failedPayments": 2
  }
}
```

---

## Notifications

**Real-time Event Notifications**

### Key Endpoints

```
GET /api/notifications
PATCH /api/notifications/:id/read
DELETE /api/notifications/:id
PATCH /api/notifications/mark-all-read
```

### Notification Data

```typescript
interface Notification {
  id: string;
  type: "success" | "warning" | "error" | "info";
  title: string;
  message: string;
  actionUrl?: string;
  isRead: boolean;
  createdAt: string;
}
```

### Features

- Bell icon in header with unread badge
- Dropdown panel (max 396px height, scrollable)
- Filter tabs: All, Unread, Success, Warning, Error, Info
- 30-second polling for new notifications
- Mark as read / Delete options
- Relative timestamps ("2h ago")

---

## Integration Checklist

### Sidebar Navigation

- ✅ New routes linked in navigation
- ✅ Role-based access control
- ✅ Icons from lucide-react
- ✅ Collapse/expand functionality

### Layout

- ✅ NotificationsPanel integrated in header
- ✅ Responsive layout (mobile/tablet/desktop)
- ✅ Sticky header with blur effect
- ✅ Content padding and spacing

### App Router

- ✅ Protected routes with ProtectedRoute
- ✅ Layout wrapper for all protected routes
- ✅ Error boundaries ready (import ProtectedRoute)
- ✅ 404 fallback to dashboard/login

### Authentication

- ✅ JWT token in localStorage
- ✅ Authorization header on all API calls
- ✅ Automatic token refresh (ready for implementation)

---

## Common Patterns

### API Call with Auth

```typescript
const token = localStorage.getItem("token");
const response = await fetch("/api/endpoint", {
  method: "GET",
  headers: {
    Authorization: `Bearer ${token}`,
  },
});
```

### Loading State

```typescript
const [loading, setLoading] = useState(false);
if (loading) return <Loader className="w-8 h-8 animate-spin text-primary-600" />;
```

### Error Display

```typescript
{error && (
  <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
    <AlertCircle className="w-5 h-5 text-red-600" />
    <p className="text-red-700">{error}</p>
  </div>
)}
```

### Modal Dialog

```typescript
{showModal && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    {/* Modal content */}
  </div>
)}
```

---

## Testing Guide

### Component Tests

```typescript
import { render, screen, fireEvent } from "@testing-library/react";
import CsvImporterPage from "@/pages/CsvImporterPage";

test("should upload and validate CSV", async () => {
  render(<CsvImporterPage />);
  const input = screen.getByRole("button", { name: /select file/i });
  fireEvent.click(input);
  // Assert validation results
});
```

### API Mock

```typescript
vi.mock("@/services/api", () => ({
  fetchProviders: vi.fn().mockResolvedValue([...]),
}));
```

---

## Troubleshooting

| Issue                      | Solution                                            |
| -------------------------- | --------------------------------------------------- |
| "Token not found"          | Check localStorage.getItem("token") in console      |
| API 401 Unauthorized       | Token expired - user needs to login again           |
| API 403 Forbidden          | User role doesn't have access - check role in route |
| CSV validation fails       | Check file size (max 10MB) and format               |
| Notifications don't appear | Check polling interval (30s default)                |
| Charts not rendering       | Verify recharts is installed and imported correctly |

---

## Performance Tips

1. **Memoize Components**: Use `React.memo()` for list items
2. **Pagination**: Implement for large datasets (providers, webhooks)
3. **Caching**: Store API responses in Zustand store
4. **Code Splitting**: Dynamic imports for heavy components
5. **Image Optimization**: Use WebP format for icons

---

## File Structure Reference

```
frontend/src/
├── pages/
│   ├── CsvImporterPage.tsx
│   ├── ProvidersPage.tsx
│   ├── AnalyticsDashboardPage.tsx
│   ├── ScheduleManagerPage.tsx
│   ├── WebhookManagerPage.tsx
│   └── ... (existing pages)
├── components/
│   ├── NotificationsPanel.tsx
│   ├── Sidebar.tsx (updated)
│   ├── Layout.tsx (updated)
│   └── ... (existing components)
├── services/
│   ├── api.ts (use for centralized API calls)
│   └── ... (existing services)
├── store/
│   ├── auth-store.ts
│   └── ... (existing stores)
└── types/
    └── ... (existing types)
```

---

## Next Actions

1. **Backend Alignment** - Fix schema field names in services
2. **API Testing** - Verify all endpoints work correctly
3. **Component Testing** - Add unit/integration tests
4. **Performance** - Implement pagination and caching
5. **E2E Testing** - Test critical user flows

---

**Updated**: January 18, 2026  
**Version**: Phase 4 Complete
