# AMR Application - Feature Navigation Guide

## Main Dashboard

**URL**: `/dashboard`

Quick access to all features:

- 📦 **Batches** - Create and manage payment batches
- 💳 **Payments** - Track payment processing
- ⚖️ **Reconciliation** - Resolve payment discrepancies
- 📊 **Reports** - Generate Excel/PDF reports
- 👥 **User Management** (Admin only) - Manage users and roles

---

## Batch Management

### List Batches

**URL**: `/batches`

Features:

- Filter by status (DRAFT, UPLOADED, PROCESSING, COMPLETED, FAILED, CANCELLED)
- Pagination support
- Create new batch button
- View batch details

### Create Batch

**URL**: `/batches/create`

Features:

- Name (required)
- Description (optional)
- Auto-redirect to batch detail after creation

### Batch Details

**URL**: `/batches/:id`

Features:

- **For DRAFT batches**: Upload CSV file with payment data
- **For uploaded batches**: View payments & reports
- Stats: Total items, Successful, Failed, Success rate
- Payment items table (click to view detail)
- Action buttons:
  - 💳 Payments - Process and track payments
  - 📊 Reports - Generate and download reports

**CSV Format** (for upload):

```
phoneNumber,amount,reference
265991234567,5000,REF-001
2659912345678,10000,REF-002
0991234567,7500,REF-003
```

---

## Payment Processing

### Payment List

**URL**: `/batches/:batchId/payments`

Features:

- List all payments in batch
- Filter by status (PENDING, SENT, CONFIRMED, FAILED)
- Process batch button (triggers payment to Airtel gateway)
- Confirm individual payments
- Transaction ID tracking
- Real-time status updates

### Payment Actions

- **Process Batch**: Initiates sending all pending payments
- **Confirm**: Mark sent payment as confirmed/received
- **View Details**: Check transaction ID and amount

---

## Reconciliation

### Discrepancy Dashboard

**URL**: `/reconciliation`

Features:

- Table of all unresolved discrepancies
- Shows:
  - Phone number
  - Intended amount
  - Actual amount (what was received)
  - Discrepancy amount (color-coded)
  - Discrepancy type (UNDERPAID, OVERPAID, FAILED)
- Resolution panel (right side)
- Click row to select discrepancy

### Resolve Discrepancy

1. Select a discrepancy from list
2. Review the amounts (intended vs actual)
3. Enter resolution notes (required)
4. Click "Mark as Resolved"
5. Row disappears from list after resolution

---

## Report Generation

### Reports Page

**URL**: `/batches/:batchId/reports`

Features:

- Generate Excel Report
  - Contains batch summary, items, reconciliation status
  - Format: .xlsx file
  - Click to download
- Generate PDF Report
  - Contains formatted batch report
  - Format: .pdf file
  - Click to download

- Report History
  - Table of all previously generated reports
  - Shows: Type, Generated date, File size, Download link
  - Click download to get file

---

## Admin User Management

### User Management Page

**URL**: `/admin/users` (Admin only)

Features:

- **User List** (left side)
  - All users with roles
  - Change role via dropdown
  - Delete user button
  - Created date
- **Create User Form** (right side)
  - First Name (required)
  - Last Name (required)
  - Email (required, must be unique)
  - Password (required, min 6 chars)
  - Role: VIEWER, FINANCE, or ADMIN
  - Click "Create User" to save

### User Roles

| Role        | Permissions                                                                          |
| ----------- | ------------------------------------------------------------------------------------ |
| **VIEWER**  | Read batches, payments, reports                                                      |
| **FINANCE** | VIEWER + Process payments, confirm payments, generate reports, resolve discrepancies |
| **ADMIN**   | Full access including user management                                                |

---

## API Endpoints Summary

### Authentication

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user
- `POST /api/auth/change-password` - Change password

### Batches

- `POST /api/batches` - Create batch
- `GET /api/batches` - List batches
- `GET /api/batches/:id` - Get batch details
- `POST /api/batches/:id/upload` - Upload CSV file
- `GET /api/batches/:id/stats` - Get batch statistics
- `DELETE /api/batches/:id` - Delete batch

### Payments

- `POST /api/payments/process-batch/:id` - Process all payments
- `GET /api/payments/batch/:id` - Get batch payments
- `POST /api/payments/:id/confirm` - Confirm payment
- `GET /api/payments/:id` - Get payment details

### Reconciliation

- `POST /api/reconciliation/reconcile-batch/:id` - Reconcile batch
- `GET /api/reconciliation/batch/:id` - Get reconciliation details
- `GET /api/reconciliation/discrepancies` - Get unresolved discrepancies
- `POST /api/reconciliation/:id/resolve` - Resolve discrepancy

### Reports

- `POST /api/reports/excel/:id` - Generate Excel report
- `POST /api/reports/pdf/:id` - Generate PDF report
- `GET /api/reports/:id` - Get reports for batch
- `GET /api/reports/:id/download/:type` - Download report file

### Users (Admin only)

- `POST /api/users` - Create user
- `GET /api/users` - List users
- `GET /api/users/:id` - Get user
- `PATCH /api/users/:id` - Update user role
- `DELETE /api/users/:id` - Delete user
- `POST /api/users/:id/reset-password` - Reset password

---

## Common Workflows

### Workflow 1: Process a Batch of Payments

1. Go to `/batches`
2. Create new batch or select existing DRAFT batch
3. Upload CSV file with payment data
4. Batch status changes to UPLOADED
5. Go to batch details → click "💳 Payments"
6. Click "Process Batch" button
7. Payments are sent to Airtel gateway
8. Review results and confirm received payments

### Workflow 2: Resolve Payment Discrepancies

1. Go to `/reconciliation`
2. Review list of unresolved discrepancies
3. Click on a discrepancy row to select it
4. Review intended vs actual amount in side panel
5. Enter notes explaining the discrepancy
6. Click "Mark as Resolved"
7. Continue with next discrepancy

### Workflow 3: Generate & Download Reports

1. Go to `/batches`
2. Select a batch (status ≠ DRAFT)
3. Click "📊 Reports" button
4. Click "Generate Excel" or "Generate PDF"
5. Wait for report to be generated
6. Click download button on report card
7. Or scroll down and download from history table

### Workflow 4: Manage User Accounts (Admin)

1. Go to `/admin/users`
2. View all users and their roles
3. To change role: Select new role from dropdown
4. To delete user: Click "Delete" and confirm
5. To add user: Fill form on right and click "Create User"
6. New users can login with provided credentials

---

## Test Credentials

**Admin Account**

- Email: `admin@amr.mw`
- Password: `admin123`
- Role: ADMIN (full access)

**Create additional test users** via Admin interface

---

## Quick Tips

✅ **CSV Format**: Use Malawi phone numbers (265XXXXXXXXX or 0XXXXXXXXX)
✅ **Amounts**: Use numeric values (no currency symbols), max 999,999.99
✅ **Pagination**: Default 20 items per page, adjustable
✅ **Auto-refresh**: Lists refresh after operations (add, delete, process)
✅ **Error Messages**: Appear inline with options to dismiss
✅ **Loading States**: Buttons disabled during async operations
✅ **Mobile Responsive**: All pages work on mobile devices

---

## Troubleshooting

| Issue                        | Solution                                                 |
| ---------------------------- | -------------------------------------------------------- |
| Can't upload CSV             | Check format: 3 columns (phoneNumber, amount, reference) |
| Process batch fails          | Ensure batch has items from CSV upload                   |
| Can't download report        | Report may still be generating, refresh page             |
| User can't access admin page | Only ADMIN role can access `/admin/users`                |
| Lost token after refresh     | Token stored in localStorage, auto-restored on login     |

---

Last Updated: January 17, 2026
Version: 1.0 - Feature Complete MVP
