# System-Wide Icon Usage Guide

**Last Updated**: 17 January 2026  
**Icon Library**: Lucide React (v0.562.0)  
**Scope**: All UI elements (sidebar, nav, buttons, tables, empty states, modals)

---

## Quick Reference: Icon Mapping

Use these icons consistently everywhere they represent the same concept:

| Concept              | Icon Component    | Context                       | Example                             |
| -------------------- | ----------------- | ----------------------------- | ----------------------------------- |
| **Money Transfer**   | `ArrowRightLeft`  | Payments, transactions, flows | "Send Payment", Payments nav item   |
| **Invoice/Receipt**  | `FileText`        | Billing, documents            | "View Invoice", Billing nav item    |
| **Sync/Reconcile**   | `RefreshCw`       | Reconciliation, matching      | "Reconcile Now", Reconciliation nav |
| **Currency**         | `Banknote`        | Pricing, amounts              | "Pricing Plans", Price display      |
| **Analytics/Charts** | `BarChart3`       | Reports, data viz             | "View Report", Reports nav item     |
| **Security/Lock**    | `ShieldCheck`     | Authentication, 2FA           | "2FA Setup", Security nav item      |
| **History/Record**   | `ScrollText`      | Audit logs, records           | "View Audit Log", Audit Logs nav    |
| **User Account**     | `User`            | User management, profiles     | "User Settings", Users admin        |
| **Dashboard**        | `LayoutDashboard` | Overview, home                | Dashboard nav item                  |
| **Grouped Items**    | `Package`         | Batches, collections          | "Batch Operations", Batches nav     |
| **Settings**         | `Settings`        | Configuration, preferences    | Settings nav item                   |
| **Trends/Growth**    | `TrendingUp`      | Analytics, metrics            | Analytics nav item                  |

---

## Usage Examples

### Navigation Sidebar

```typescript
import { ArrowRightLeft, FileText, RefreshCw, Banknote, BarChart3 } from "lucide-react";

const navItems = [
  { path: "/payments", label: "Payments", icon: ArrowRightLeft },
  { path: "/billing", label: "Billing", icon: FileText },
  { path: "/reconciliation", label: "Reconciliation", icon: RefreshCw },
  { path: "/pricing", label: "Pricing", icon: Banknote },
  { path: "/reports", label: "Reports", icon: BarChart3 },
];

// Render
navItems.map(item => (
  <Link key={item.path} to={item.path}>
    <item.icon className="w-5 h-5 group-hover:scale-125 transition-transform" />
    <span>{item.label}</span>
  </Link>
))
```

### Action Buttons

```typescript
import { ShieldCheck, FileText, Banknote } from "lucide-react";

// Primary action with icon
<button className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded">
  <ShieldCheck className="w-5 h-5" />
  <span>Verify Security</span>
</button>

// Secondary action
<button className="flex items-center gap-2 text-gray-600 hover:text-primary-700">
  <FileText className="w-4 h-4" />
  <span>Download Invoice</span>
</button>
```

### Empty States

```typescript
import { BarChart3, Banknote } from "lucide-react";

// Empty reports state
<div className="flex flex-col items-center justify-center gap-4 py-12">
  <BarChart3 className="w-6 h-6 text-gray-400" />
  <p className="text-gray-500">No reports yet. Create your first batch.</p>
</div>

// Empty pricing state
<div className="flex flex-col items-center justify-center gap-4 py-12">
  <Banknote className="w-6 h-6 text-gray-400" />
  <p className="text-gray-500">No pricing plans configured.</p>
</div>
```

### Table Row Actions

```typescript
import { ArrowRightLeft, ShieldCheck, FileText } from "lucide-react";

<tr>
  <td>{transaction.amount}</td>
  <td className="flex gap-2">
    <button title="View Details">
      <ArrowRightLeft className="w-4 h-4 text-gray-600" />
    </button>
    <button title="Verify">
      <ShieldCheck className="w-4 h-4 text-gray-600" />
    </button>
    <button title="Download Receipt">
      <FileText className="w-4 h-4 text-gray-600" />
    </button>
  </td>
</tr>
```

### Alerts & Status Indicators

```typescript
import { ShieldCheck, AlertCircle } from "lucide-react";

// Success alert
<div className="flex gap-3 p-4 bg-green-50 border border-green-200 rounded">
  <ShieldCheck className="w-5 h-5 text-green-600 flex-shrink-0" />
  <p className="text-green-800">Reconciliation completed successfully</p>
</div>

// Warning alert
<div className="flex gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded">
  <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0" />
  <p className="text-yellow-800">Verification required for this action</p>
</div>
```

### Card Headers

```typescript
import { Banknote, User } from "lucide-react";

<div className="flex items-center gap-3 mb-4">
  <Banknote className="w-6 h-6 text-primary-700" />
  <h3 className="text-lg font-semibold">Pricing Plans</h3>
</div>

<div className="flex items-center gap-3 mb-4">
  <User className="w-6 h-6 text-primary-700" />
  <h3 className="text-lg font-semibold">User Accounts</h3>
</div>
```

---

## Styling Guidelines

### Size Standards

- **Navigation**: `w-5 h-5` (20px)
- **Buttons**: `w-4 h-4` or `w-5 h-5` (16px or 20px)
- **Cards/Headers**: `w-6 h-6` (24px)
- **Empty States**: `w-8 h-8` or `w-6 h-6` (32px or 24px)

### Color Patterns

```typescript
// Inactive/default
className = "text-gray-500 dark:text-gray-400";

// Active/hover
className = "text-primary-700 dark:text-primary-300";

// Disabled
className = "text-gray-300 dark:text-gray-700 opacity-50";

// Success
className = "text-green-600 dark:text-green-400";

// Warning
className = "text-yellow-600 dark:text-yellow-400";

// Error
className = "text-red-600 dark:text-red-400";
```

### Transitions

```typescript
// Hover scale
className = "hover:scale-110 transition-transform duration-200";

// Hover opacity
className = "hover:opacity-75 transition-opacity duration-200";

// Hover color
className = "hover:text-primary-700 transition-colors duration-200";

// Combined
className = "group-hover:scale-125 transition-transform duration-300";
```

---

## Icon Selection Flowchart

When you need to add a new icon:

```
1. What is the concept? (payment, security, reporting, etc.)
   ↓
2. Check the mapping above ↑
   ↓
3. Does a matching icon exist?
   ├─ YES → Use that icon ✓
   └─ NO → Choose closest match from mapping
   ↓
4. Is it used elsewhere in the app?
   ├─ YES → Use the SAME icon for consistency ✓
   └─ NO → Document the choice for future reference
   ↓
5. Apply consistent sizing & color patterns
   ↓
6. Done! ✓
```

---

## Common Mistakes to Avoid

❌ **DON'T**: Mix Lucide icons with emojis in the same UI  
✅ **DO**: Use only Lucide React icons across all components

❌ **DON'T**: Use different icons for the same concept  
✅ **DO**: Reuse the same `ArrowRightLeft` for all "Payments" contexts

❌ **DON'T**: Vary icon sizes randomly  
✅ **DO**: Keep `w-5 h-5` for nav items, `w-4 h-4` for buttons

❌ **DON'T**: Create new icon mappings without checking existing ones  
✅ **DO**: Reference this guide before selecting an icon

❌ **DON'T**: Use color alone to indicate state  
✅ **DO**: Use color + optional scale/opacity changes for better accessibility

---

## Adding New Icon Mappings

If you discover a UI element that doesn't fit existing mappings:

1. **Identify the concept** – What does this UI element represent?
2. **Search Lucide docs** – Browse [lucide.dev](https://lucide.dev) for best match
3. **Document it** – Add entry to this guide with context and examples
4. **Use consistently** – Apply the same icon everywhere that concept appears
5. **Update this file** – Keep the mapping current for future developers

**Example: "Export Data"**

- Concept: downloading, saving, exporting
- Best icon: `Download` (if available) or `SaveAs`
- Used in: batch export button, data download modal, export menu
- Add to mapping: Export → Download icon

---

## Implementation Checklist

Before committing icon changes:

- [ ] Icon is from Lucide React library
- [ ] Same icon used for same concept throughout app
- [ ] Icon size consistent with context (w-4 h-4, w-5 h-5, or w-6 h-6)
- [ ] Color scheme matches design system (gray-500 default, primary-700 active)
- [ ] Hover/active states apply appropriate transitions
- [ ] Icon is semantically meaningful (not just decorative)
- [ ] Documentation updated if new mapping added
- [ ] TypeScript imports are correct

---

## Quick Icon Import Template

```typescript
import {
  LayoutDashboard,
  Package,
  ArrowRightLeft,
  RefreshCw,
  BarChart3,
  TrendingUp,
  Banknote,
  FileText,
  ShieldCheck,
  ScrollText,
  User,
  Settings,
  Download, // Add new icons as needed
  AlertCircle,
} from "lucide-react";
```

---

## Related Documentation

- **Copilot Instructions**: [.github/copilot-instructions.md](.github/copilot-instructions.md) (SYSTEM-WIDE ICON USAGE section)
- **Sidebar Implementation**: [frontend/src/components/Sidebar.tsx](frontend/src/components/Sidebar.tsx)
- **Lucide React**: [lucide.dev](https://lucide.dev) (1000+ icons available)
- **Design System**: [DESIGN_SYSTEM_UNIFIED.md](DESIGN_SYSTEM_UNIFIED.md)

---

**Last Reviewed**: 17 January 2026  
**Status**: ✅ Active & Maintained
