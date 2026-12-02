# 🎯 Quick Integration Guide - Apply Improvements Elsewhere

This guide shows how to apply the v3.0 improvements to other pages in your application.

---

## 1️⃣ Add Toast Feedback (Already Working Globally)

**Status**: ✅ **Automatic** - No additional code needed!

The API client interceptor automatically shows toasts for:

- ✅ All successful mutations (POST, PUT, DELETE, PATCH)
- ✅ All failed requests
- ✅ Error messages with context

**What happens automatically**:

```typescript
// When user creates a batch, Toast shows automatically
const response = await apiClient.createBatch(name, description);
// Toast: "✓ POST request successful"

// When an error occurs, Toast shows automatically
try {
  await apiClient.deleteBatch(id);
} catch (err) {
  // Toast: "✗ Failed to delete batch: Not found"
}
```

---

## 2️⃣ Add DataTable + Pagination to Any List Page

**Use this pattern for**: Payments, Reconciliation, Audit Logs, etc.

### Step 1: Import Components

```typescript
import DataTable from "@/components/DataTable";
import Pagination from "@/components/Pagination";
import SearchFilter from "@/components/SearchFilter";
```

### Step 2: Define Columns

```typescript
const columns = [
  {
    key: "id",
    label: "ID",
    sortable: true,
    render: (item: any) => <code className="text-xs">{item.id.substring(0, 8)}...</code>,
  },
  {
    key: "status",
    label: "Status",
    sortable: true,
    render: (item: any) => (
      <span className={`px-3 py-1 rounded-full text-sm ${getStatusColor(item.status)}`}>
        {item.status}
      </span>
    ),
  },
  {
    key: "amount",
    label: "Amount",
    sortable: true,
    render: (item: any) => `${item.amount.toFixed(2)} MWK`,
  },
  {
    key: "actions",
    label: "Actions",
    sortable: false,
    render: (item: any) => (
      <button onClick={() => navigate(`/details/${item.id}`)}>
        View
      </button>
    ),
  },
];
```

### Step 3: Add State

```typescript
const [sortColumn, setSortColumn] = useState<string | null>("createdAt");
const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
const [searchTerm, setSearchTerm] = useState("");
const [page, setPage] = useState(1);

// Filter data
const filtered = items.filter((item) =>
  item.name.toLowerCase().includes(searchTerm.toLowerCase()),
);
```

### Step 4: Render Components

```typescript
<SearchFilter
  value={searchTerm}
  onChange={setSearchTerm}
  placeholder="Search items..."
  onClear={() => setSearchTerm("")}
/>

<DataTable
  columns={columns}
  data={filtered}
  sortColumn={sortColumn}
  sortDirection={sortDirection}
  onSort={(col) => {
    if (sortColumn === col) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(col);
      setSortDirection("asc");
    }
  }}
  loading={isLoading}
  emptyMessage="No items found"
/>

{pages > 1 && (
  <Pagination
    currentPage={page}
    totalPages={pages}
    onPageChange={setPage}
  />
)}
```

---

## 3️⃣ Add Form Validation to Any Form

**Use this pattern for**: All create/edit pages

### Step 1: Import Validation

```typescript
import { validateForm, getFieldError, hasErrors } from "@/utils/validation";
```

### Step 2: Define Validation Rules

```typescript
const validationRules = {
  name: ["required", "minLength:3", "maxLength:100"],
  email: ["required", "email"],
  phone: ["required", "phone"], // Malawi format: +265/0XXXXXXXXX
  amount: ["required", "amount"], // Positive numbers only
  confirmPassword: ["required", "match:password"], // Matches password field
  description: ["maxLength:500"],
};
```

### Step 3: Add Form State

```typescript
const [formData, setFormData] = useState({ name: "", email: "" });
const [errors, setErrors] = useState<Array<{ field: string; message: string }>>(
  [],
);
const [touched, setTouched] = useState<Set<string>>(new Set());
```

### Step 4: Handle Field Changes

```typescript
const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const { name, value } = e.target;
  setFormData((prev) => ({ ...prev, [name]: value }));

  // Validate if field was touched
  if (touched.has(name)) {
    const fieldErrors = validateForm(
      { [name]: value },
      { [name]: validationRules[name as keyof typeof validationRules] },
    );
    setErrors((prev) => [
      ...prev.filter((e) => e.field !== name),
      ...fieldErrors,
    ]);
  }
};

const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
  const { name } = e.target;
  setTouched((prev) => new Set(prev).add(name));

  // Validate field
  const fieldErrors = validateForm(
    { [name]: formData[name as keyof typeof formData] },
    { [name]: validationRules[name as keyof typeof validationRules] },
  );
  setErrors((prev) => [
    ...prev.filter((e) => e.field !== name),
    ...fieldErrors,
  ]);
};
```

### Step 5: Handle Submit

```typescript
const handleSubmit = (e: React.FormEvent) => {
  e.preventDefault();

  // Mark all fields as touched
  setTouched(new Set(Object.keys(formData)));

  // Validate entire form
  const formErrors = validateForm(formData, validationRules);
  setErrors(formErrors);

  if (formErrors.length === 0) {
    // Submit form - Toast will show automatically
    apiClient.createItem(formData);
  }
};
```

### Step 6: Render Form Fields

```typescript
<input
  name="email"
  value={formData.email}
  onChange={handleChange}
  onBlur={handleBlur}
  className={`border rounded-lg ${
    getFieldError(errors, "email")
      ? "border-red-400 focus:ring-red-500"
      : "border-gray-300 focus:ring-primary-500"
  }`}
/>
{getFieldError(errors, "email") && (
  <p className="text-red-600 text-sm mt-1">
    {getFieldError(errors, "email")}
  </p>
)}
```

---

## 4️⃣ Add Export Buttons (CSV & JSON)

**Use this pattern for**: Any data list page

### Step 1: Import Export Functions

```typescript
import { exportToCSV, exportToJSON } from "@/utils/export";
import { FileSpreadsheet, FileJson } from "lucide-react";
```

### Step 2: Add Export Handlers

```typescript
const handleExportCSV = () => {
  try {
    const dataForExport = items.map((item) => ({
      id: item.id,
      name: item.name,
      status: item.status,
      amount: item.amount,
      createdAt: new Date(item.createdAt).toLocaleDateString(),
    }));

    exportToCSV(
      dataForExport,
      ["id", "name", "status", "amount", "createdAt"],
      "items-export",
    );
    // Toast shows automatically via apiClient
  } catch (err) {
    addToast("Failed to export CSV", "error");
  }
};

const handleExportJSON = () => {
  try {
    const dataForExport = {
      exportDate: new Date().toISOString(),
      totalItems: items.length,
      items: items,
    };

    exportToJSON(dataForExport, "items-export");
    // Toast shows automatically via apiClient
  } catch (err) {
    addToast("Failed to export JSON", "error");
  }
};
```

### Step 3: Add Export Buttons

```typescript
<div className="flex gap-2">
  <button
    onClick={handleExportCSV}
    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
  >
    <FileSpreadsheet className="w-4 h-4" />
    Export CSV
  </button>
  <button
    onClick={handleExportJSON}
    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg"
  >
    <FileJson className="w-4 h-4" />
    Export JSON
  </button>
</div>
```

---

## 5️⃣ Add Metric Widgets to Dashboard

**Use this pattern for**: Dashboard enhancements

### Step 1: Import Component

```typescript
import MetricWidget from "@/components/MetricWidget";
```

### Step 2: Fetch Data

```typescript
const [metrics, setMetrics] = useState({
  totalItems: 0,
  activeItems: 0,
  completedItems: 0,
  loading: true,
});

useEffect(() => {
  const fetchMetrics = async () => {
    try {
      const response = await apiClient.get("/analytics/metrics");
      setMetrics({
        totalItems: response.data.total,
        activeItems: response.data.active,
        completedItems: response.data.completed,
        loading: false,
      });
    } catch (err) {
      setMetrics((prev) => ({ ...prev, loading: false }));
    }
  };

  fetchMetrics();
  const interval = setInterval(fetchMetrics, 30000); // Refresh every 30s
  return () => clearInterval(interval);
}, []);
```

### Step 3: Render Metrics

```typescript
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
  <MetricWidget
    title="Total Items"
    value={metrics.totalItems}
    icon={<Package className="w-5 h-5" />}
    color="blue"
    loading={metrics.loading}
    change={{ value: 12, isPositive: true }}
    footer="All-time total"
  />
  <MetricWidget
    title="Active"
    value={metrics.activeItems}
    icon={<Clock className="w-5 h-5" />}
    color="green"
    loading={metrics.loading}
    change={{ value: 8, isPositive: true }}
    footer="Currently processing"
  />
  <MetricWidget
    title="Completed"
    value={metrics.completedItems}
    icon={<CheckCircle className="w-5 h-5" />}
    color="purple"
    loading={metrics.loading}
    footer="Total completed"
  />
</div>
```

---

## 📝 Validation Rules Reference

Available validation rules:

```typescript
const rules = {
  required: "Field is required",
  email: "Must be a valid email",
  phone: "Must be valid Malawi phone format (+265 or 0XXXXXXXXX)",
  amount: "Must be a positive number",
  minLength:N: `Minimum ${N} characters`,
  maxLength:N: `Maximum ${N} characters`,
  min:N: `Must be at least ${N}`,
  max:N: `Must be at most ${N}`,
  match:fieldName: `Must match ${fieldName}`,
};

// Usage
const rules = {
  password: ["required", "minLength:8"],
  confirmPassword: ["required", "match:password"],
  email: ["required", "email"],
  phone: ["required", "phone"],
  amount: ["required", "amount", "min:100", "max:10000000"],
};
```

---

## 🎨 Component Props Reference

### DataTable

```typescript
interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  sortColumn?: string | null;
  sortDirection?: "asc" | "desc";
  onSort?: (column: string) => void;
  emptyMessage?: string;
}
```

### Pagination

```typescript
interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  loading?: boolean;
}
```

### SearchFilter

```typescript
interface SearchFilterProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onClear?: () => void;
  disabled?: boolean;
}
```

### MetricWidget

```typescript
interface MetricWidgetProps {
  title: string;
  value: string | number;
  unit?: string;
  change?: { value: number; isPositive: boolean };
  icon: React.ReactNode;
  color: "blue" | "green" | "purple" | "amber" | "red";
  loading?: boolean;
  footer?: string;
}
```

---

## ✅ Implementation Checklist

When adding these improvements to a new page:

- [ ] Import required components/utilities
- [ ] Define validation rules (if form)
- [ ] Add state management
- [ ] Implement handlers (onChange, onBlur, onSubmit)
- [ ] Render components with proper props
- [ ] Test with valid data
- [ ] Test with invalid data
- [ ] Test with error states
- [ ] Verify Toast notifications
- [ ] Check responsive design

---

## 🚀 Next Steps

1. **Copy this pattern to PaymentListPage** - Sort, filter, export payments
2. **Apply to ReconciliationPage** - Sort discrepancies, export results
3. **Apply to AuditLogsPage** - Search, filter, export audit data
4. **Add metrics to AdminPage** - User activity, system metrics
5. **Enhance SettingsPage** - Form validation for account changes

---

**All tools are ready! Apply these patterns throughout the application for consistency.** ✨
