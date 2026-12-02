# Platform Enhancement Implementation Guide

## New Utilities & Components Added

### 1. **Toast Notifications** (Real-time User Feedback)

**Location**: `@/store/notification-store.ts` & `@/components/Toast.tsx`

```typescript
import { useNotificationStore } from "@/store/notification-store";

function MyComponent() {
  const { addToast } = useNotificationStore();

  const handleSuccess = () => {
    addToast("Batch processed successfully!", "success", 3000);
  };

  const handleError = () => {
    addToast("Failed to process batch", "error", 5000);
  };

  return (
    <button onClick={handleSuccess}>Process</button>
  );
}
```

**Types**: `success`, `error`, `warning`, `info`
**Duration**: milliseconds (0 = no auto-dismiss)

---

### 2. **Pagination Component**

**Location**: `@/components/Pagination.tsx`

```typescript
import Pagination from "@/components/Pagination";
import { useState } from "react";

function PaymentsList() {
  const [page, setPage] = useState(1);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    loadPayments(newPage);
  };

  return (
    <Pagination
      currentPage={page}
      totalPages={10}
      onPageChange={handlePageChange}
      isLoading={isLoading}
    />
  );
}
```

---

### 3. **Search/Filter Component**

**Location**: `@/components/SearchFilter.tsx`

```typescript
import SearchFilter from "@/components/SearchFilter";
import { useState } from "react";

function BatchList() {
  const [search, setSearch] = useState("");

  return (
    <SearchFilter
      placeholder="Search batches..."
      value={search}
      onChange={setSearch}
      onClear={() => setSearch("")}
    />
  );
}
```

---

### 4. **Form Validation**

**Location**: `@/utils/validation.ts`

```typescript
import { validateForm, getFieldError } from "@/utils/validation";
import { useState } from "react";

function CreateBatchForm() {
  const [formData, setFormData] = useState({ name: "", amount: "" });
  const [errors, setErrors] = useState([]);

  const rules = {
    name: ["required", "minLength:3", "maxLength:100"],
    amount: ["required", "amount", "min:100"],
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateForm(formData, rules);

    if (validationErrors.length === 0) {
      // Submit form
    } else {
      setErrors(validationErrors);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
      />
      {getFieldError(errors, "name") && (
        <p className="text-red-600 text-sm">
          {getFieldError(errors, "name")}
        </p>
      )}
    </form>
  );
}
```

**Available Rules**:

- `required` - Field is required
- `email` - Valid email format
- `phone` - Valid phone number
- `amount` - Valid positive amount
- `minLength:N` - Minimum characters
- `maxLength:N` - Maximum characters
- `min:N` - Minimum value
- `max:N` - Maximum value
- `match:fieldName` - Must match another field

---

### 5. **Data Table with Sorting**

**Location**: `@/components/DataTable.tsx`

```typescript
import DataTable, { Column } from "@/components/DataTable";
import { useState } from "react";

function PaymentsTable() {
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const columns: Column[] = [
    { key: "id", label: "ID", sortable: true },
    { key: "phone", label: "Phone Number", sortable: true },
    {
      key: "amount",
      label: "Amount",
      sortable: true,
      render: (value) => `${value.toFixed(2)} MWK`
    },
    {
      key: "status",
      label: "Status",
      render: (value) => (
        <span className={`px-2 py-1 rounded text-xs font-medium ${
          value === "CONFIRMED" ? "bg-green-100 text-green-800" : "bg-gray-100"
        }`}>
          {value}
        </span>
      )
    },
  ];

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDir("asc");
    }
  };

  return (
    <DataTable
      columns={columns}
      data={payments}
      sortColumn={sortColumn}
      sortDirection={sortDir}
      onSort={handleSort}
      onRowClick={(row) => navigate(`/payments/${row.id}`)}
      emptyMessage="No payments found"
    />
  );
}
```

---

### 6. **Export Functionality**

**Location**: `@/utils/export.ts`

```typescript
import { exportToCSV, exportToJSON } from "@/utils/export";

function ReportsList() {
  const handleExport = (format: "csv" | "json") => {
    const data = reports.map(r => ({
      "Batch Name": r.batchName,
      "Success Rate": `${(r.successRate * 100).toFixed(1)}%`,
      "Total Amount": `${r.totalAmount.toFixed(2)} MWK`,
      "Created": new Date(r.createdAt).toLocaleDateString(),
    }));

    if (format === "csv") {
      exportToCSV(data, undefined, {
        filename: `reports-${new Date().toISOString().split('T')[0]}.csv`,
      });
    } else {
      exportToJSON(data, {
        filename: `reports-${new Date().toISOString().split('T')[0]}.json`,
      });
    }
  };

  return (
    <div className="flex gap-2">
      <button onClick={() => handleExport("csv")}>Export CSV</button>
      <button onClick={() => handleExport("json")}>Export JSON</button>
    </div>
  );
}
```

---

## Integration Checklist

- [x] Toast notifications system working
- [x] Pagination component created
- [x] Search/filter component created
- [x] Form validation utilities available
- [x] Data table with sorting ready
- [x] Export utilities for CSV/JSON
- [ ] Update existing pages to use new components
- [ ] Add toast feedback to all API calls
- [ ] Implement pagination on batch/payment lists
- [ ] Add sorting to data tables
- [ ] Add export buttons to reports

## Next Steps for Maximum Impact

1. **Update BatchListPage** to use DataTable + Pagination
2. **Integrate Toast notifications** into all API calls via axios interceptor
3. **Add search** to all major list pages
4. **Implement export buttons** on Reports and Payments pages
5. **Add form validation** to all create/edit forms
6. **Enhance Dashboard** with real-time metrics widgets

## Architecture Benefits

✅ **Consistency**: Shared components ensure UI consistency  
✅ **Reusability**: Components work across entire platform  
✅ **Maintainability**: Centralized logic, easier to update  
✅ **User Experience**: Professional notifications and interactions  
✅ **Scalability**: Components handle large datasets efficiently
