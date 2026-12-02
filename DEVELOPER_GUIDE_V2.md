# MMR Platform - Developer Quick Reference (v2.0)

## 🚀 Quick Start

```bash
# Start everything
npm run dev                    # Runs both frontend & backend

# Frontend only
cd frontend && npm run dev    # Vite dev server on :5175

# Backend only
cd backend && npm run dev     # Express on :3000
```

---

## 📦 New Utilities (v2.0)

### Import Toast Notifications

```typescript
import { useNotificationStore } from "@/store/notification-store";

const { addToast } = useNotificationStore();
addToast("Success!", "success", 3000);
```

### Import Validation

```typescript
import { validateForm, getFieldError } from "@/utils/validation";

const errors = validateForm(formData, { name: ["required"] });
const nameError = getFieldError(errors, "name");
```

### Import Export

```typescript
import { exportToCSV, exportToJSON } from "@/utils/export";

exportToCSV(data, ["name", "email"], { filename: "users.csv" });
exportToJSON(data, { filename: "users.json" });
```

### Import Components

```typescript
import Pagination from "@/components/Pagination";
import SearchFilter from "@/components/SearchFilter";
import DataTable from "@/components/DataTable";
import Toast from "@/components/Toast"; // Already in App.tsx
```

---

## 🎨 Validation Rules Reference

```typescript
const rules = {
  fieldName: [
    "required", // Cannot be empty
    "email", // Must be valid email
    "phone", // Malawi format
    "amount", // Positive number
    "minLength:3", // At least 3 chars
    "maxLength:50", // Max 50 chars
    "min:100", // Minimum value 100
    "max:1000000", // Maximum value
    "match:passwordField", // Match another field
  ],
};
```

---

## 🌐 API Client Usage

```typescript
import { apiClient } from "@/services/api-client";

// Batches
apiClient.createBatch(data);
apiClient.listBatches();
apiClient.getBatch(id);
apiClient.updateBatch(id, data);
apiClient.deleteBatch(id);
apiClient.processBatch(id);

// Payments
apiClient.getBatchPayments(batchId);
apiClient.confirmPayment(paymentId);

// Reports
apiClient.getReport(batchId);
apiClient.generateExcelReport(batchId);
apiClient.generatePdfReport(batchId);

// Providers
apiClient.listProviders();
apiClient.getProvider(id);
```

---

## 📊 State Management (Zustand)

```typescript
import { useAuthStore } from "@/store/auth-store";
import { useNotificationStore } from "@/store/notification-store";

// Auth
const { token, user, login, logout } = useAuthStore();

// Notifications
const { toasts, addToast, removeToast } = useNotificationStore();
```

---

## 🔗 Important Links

- Frontend: http://localhost:5175
- Backend API: http://localhost:3000
- Database: PostgreSQL @ localhost:5432
- Docs: See ENHANCEMENT_GUIDE.md
- Status: See PLATFORM_STATUS_V2.md
