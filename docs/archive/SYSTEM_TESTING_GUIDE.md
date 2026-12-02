# 🎯 AMR System Testing & Verification Guide

## Part 1: Input Data Formats

### 1. CSV Import (Bulk Payments)

**File Format:** `payments.csv`

```csv
phoneNumber,amount,description,recipientName,providerId
265888123456,5000,Salary payment,John Banda,cmkitivur0003t0ognhh66vze
265888654321,3500,Contractor fee,Jane Mbewe,cmkitivur0003t0ognhh66vze
265877123456,2000,Bonus,Peter Chikwanda,cmkitivur0003t0ognhh66vze
265866543210,7500,Quarterly bonus,Alice Phiri,cmkitivur0003t0ognhh66vze
```

**Rules:**

- Phone numbers must be valid Malawi format (265 prefix) or +265 format
- Amount in MWK currency
- Description is optional
- Provider ID must exist in system
- Max 10,000 records per batch

**Upload Process:**

1. Go to **Dashboard** → **Import CSV** button
2. Select CSV file
3. Review preview (shows first 5 rows)
4. Click **Upload Batch**
5. System creates batch with status `UPLOADED`

---

### 2. Provider Configuration

**POST** `/api/admin/providers`

**Request Body:**

```json
{
  "type": "AIRTEL_MONEY",
  "name": "Airtel Money Malawi",
  "apiUrl": "https://api.airtel.com/v1",
  "webhookUrl": "https://your-domain.com/webhooks/airtel",
  "webhookSecret": "your_webhook_secret_here",
  "enabled": true,
  "isDefault": false,
  "description": "Primary payment provider for bulk disbursements"
}
```

**Supported Provider Types:**

- `AIRTEL_MONEY` - Airtel Money Mobile Money
- `TNM_MPAMBA` - TNM Mpamba Mobile Money
- `BANK_AGGREGATOR` - Bank transfer aggregator
- `USSD_GATEWAY` - USSD-based payments

---

### 3. Batch Processing Request

**POST** `/api/batches`

**Request Body:**

```json
{
  "name": "Jan 2026 Salary Run",
  "description": "Monthly salary payments for January 2026",
  "providerId": "cmkitivur0003t0ognhh66vze",
  "items": [
    {
      "phoneNumber": "265888123456",
      "amount": 5000,
      "recipientName": "John Banda",
      "description": "Salary - January"
    }
  ]
}
```

---

## Part 2: Expected Success Outputs

### Scenario 1: Successful CSV Upload

**Step 1: Upload CSV**

```
✅ File selected: payments.csv (4 records)
📊 Preview shows:
   - 4 valid payment records
   - Total amount: MWK 18,000
   - Estimated providers: Airtel (4)
```

**Step 2: Batch Created**

```json
{
  "status": "success",
  "data": {
    "id": "batch_123xyz",
    "name": "payments.csv",
    "status": "UPLOADED",
    "itemCount": 4,
    "totalAmount": 18000,
    "successCount": 0,
    "failureCount": 0,
    "createdAt": "2026-01-18T10:30:00Z",
    "updatedAt": "2026-01-18T10:30:00Z"
  }
}
```

**Step 3: UI Displays**

- ✅ Batch card in "Batches" page shows `UPLOADED` status
- 📊 Shows 4 items, 0 processed yet
- 🔘 "Process Now" button is enabled

---

### Scenario 2: Successful Batch Processing

**Step 1: Click "Process Now"**

```
⏳ Processing started...
🔄 Sending to provider (Airtel Money)
```

**Step 2: Processing Response**

```json
{
  "status": "success",
  "data": {
    "id": "batch_123xyz",
    "status": "PROCESSING",
    "itemCount": 4,
    "successCount": 3,
    "failureCount": 1,
    "pendingCount": 0,
    "totalAmount": 18000,
    "processedAmount": 15000,
    "items": [
      {
        "id": "item_1",
        "phoneNumber": "265888123456",
        "amount": 5000,
        "status": "SUCCESS",
        "transactionId": "TXN_1001",
        "processedAt": "2026-01-18T10:31:00Z"
      },
      {
        "id": "item_2",
        "phoneNumber": "265888654321",
        "amount": 3500,
        "status": "SUCCESS",
        "transactionId": "TXN_1002",
        "processedAt": "2026-01-18T10:31:05Z"
      },
      {
        "id": "item_3",
        "phoneNumber": "265877123456",
        "amount": 2000,
        "status": "SUCCESS",
        "transactionId": "TXN_1003",
        "processedAt": "2026-01-18T10:31:10Z"
      },
      {
        "id": "item_4",
        "phoneNumber": "265866543210",
        "amount": 7500,
        "status": "FAILED",
        "error": "Insufficient provider balance",
        "processedAt": "2026-01-18T10:31:15Z"
      }
    ]
  }
}
```

**Step 3: UI Updates**

- ✅ Batch status changes to `PROCESSING` → `COMPLETED` (with 1 failure)
- 📊 Dashboard shows:
  - Success rate: **75%** (3/4)
  - Processed: **MWK 10,500**
  - Failed: **MWK 7,500**
  - 1 error message: "Insufficient provider balance"
- 🔴 Failed item highlighted in red with retry option

---

### Scenario 3: Reconciliation Success

**Step 1: Reconciliation Runs Automatically**

```
⏳ Reconciling batch_123xyz...
🔍 Checking provider status for 3 successful payments
```

**Step 2: Reconciliation Result**

```json
{
  "status": "success",
  "data": {
    "batchId": "batch_123xyz",
    "reconciliationAt": "2026-01-18T10:45:00Z",
    "items": [
      {
        "paymentId": "item_1",
        "transactionId": "TXN_1001",
        "status": "MATCHED",
        "providerStatus": "COMPLETED",
        "reconciliationStatus": "CONFIRMED"
      },
      {
        "paymentId": "item_2",
        "transactionId": "TXN_1002",
        "status": "MATCHED",
        "providerStatus": "COMPLETED",
        "reconciliationStatus": "CONFIRMED"
      },
      {
        "paymentId": "item_3",
        "transactionId": "TXN_1003",
        "status": "MATCHED",
        "providerStatus": "COMPLETED",
        "reconciliationStatus": "CONFIRMED"
      }
    ],
    "summary": {
      "matched": 3,
      "unmatched": 0,
      "discrepancies": 0
    }
  }
}
```

**Step 3: UI Shows**

- ✅ All 3 successful payments now show `RECONCILED` status
- 🎯 Green checkmarks next to each transaction
- 📋 Reconciliation page shows 0 pending items for this batch

---

### Scenario 4: Provider Stats & Analytics

**GET** `/api/admin/providers/:providerId/stats`

**Response:**

```json
{
  "status": "success",
  "data": {
    "providerId": "cmkitivur0003t0ognhh66vze",
    "providerName": "Airtel Money Malawi",
    "stats": {
      "last24Hours": {
        "total": 42,
        "successful": 40,
        "failed": 2,
        "pending": 0,
        "successRate": 95.2,
        "totalAmount": 185000
      },
      "last7Days": {
        "total": 287,
        "successful": 275,
        "failed": 12,
        "successRate": 95.8,
        "totalAmount": 1245000
      },
      "last30Days": {
        "total": 1150,
        "successful": 1100,
        "failed": 50,
        "successRate": 95.7,
        "totalAmount": 5200000
      },
      "allTime": {
        "total": 5423,
        "successful": 5180,
        "failed": 243,
        "successRate": 95.5
      },
      "reconciliation": {
        "pending": 0,
        "matched": 5180,
        "unmatched": 0
      }
    },
    "health": {
      "status": "HEALTHY",
      "lastChecked": "2026-01-18T10:50:00Z"
    }
  }
}
```

**UI Displays:**

- 📊 Provider card shows:
  - Success Rate: **95.2%** (green)
  - Transactions (24h): **42**
  - Volume (24h): **MWK 185.0M**
  - Failed: **2**
- 🟢 Health badge: `HEALTHY`
- 📈 Charts showing trend over 7/30 days

---

## Part 3: System Behavior Checklist

### Dashboard Page

- [ ] Shows total providers count
- [ ] Shows total batches processed today
- [ ] Shows total amount disbursed (all-time)
- [ ] Shows success rate (last 30 days)
- [ ] "Import CSV" button is visible and clickable
- [ ] Recent batches list shows latest 5 batches

### Batches Page

- [ ] Lists all batches with status badges:
  - `UPLOADED` = Blue
  - `PROCESSING` = Yellow
  - `COMPLETED` = Green
  - `FAILED` = Red
- [ ] Can click "View Details" to see all items
- [ ] Can click "Process Now" on UPLOADED batches
- [ ] Can click "Download Report" for CSV export
- [ ] Pagination works (shows 10 per page)

### Providers Page

- [ ] Lists all providers in grid view
- [ ] Shows stats cards for each provider:
  - Success Rate (last 24h)
  - Transaction count
  - Volume in MWK
  - Failed count
- [ ] Can click "Edit" to modify provider
- [ ] Can click "View Health" to see detailed health status
- [ ] Delete button is **disabled** for default provider (grayed out)
- [ ] Can create new provider with modal form

### Reports Page

- [ ] Filter by date range works
- [ ] Filter by provider works
- [ ] Filter by status (SUCCESS/FAILED) works
- [ ] Summary stats update when filters change
- [ ] Can download filtered report as CSV

### Reconciliation Page

- [ ] Shows pending reconciliation items
- [ ] Can click "Reconcile Now" to sync with provider
- [ ] Shows matched vs unmatched count
- [ ] Can click on item to see details
- [ ] Discrepancies highlighted in red

### Settings → Providers

- [ ] Shows all providers in expandable list
- [ ] Can add new provider
- [ ] Can edit existing provider settings
- [ ] Can set provider as default
- [ ] Can delete non-default providers

---

## Part 4: How to Verify Success

### Test 1: CSV Import to Reconciliation (Happy Path)

**Command:**

```bash
# 1. Create test CSV file
cat > /tmp/test_payments.csv << 'EOF'
phoneNumber,amount,description,recipientName,providerId
265888123456,5000,Test Payment 1,John Banda,cmkitivur0003t0ognhh66vze
265888654321,3500,Test Payment 2,Jane Mbewe,cmkitivur0003t0ognhh66vze
EOF

# 2. Upload batch via API
curl -X POST http://localhost:3000/api/batches \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "file=@/tmp/test_payments.csv"
```

**Verify:**

- ✅ Response status is 200
- ✅ Batch ID returned
- ✅ Status is "UPLOADED"
- ✅ Item count is 2
- ✅ Total amount is 8500

**In UI:**

1. Go to **Batches** page
2. Should see new batch at top with status `UPLOADED`
3. Click "View Details" → see 2 items
4. Click "Process Now" → status changes to `PROCESSING`
5. Wait 2-3 seconds → status becomes `COMPLETED`
6. Click item → see `transactionId` and `status: SUCCESS`

---

### Test 2: Provider Management

**Step 1: Add New Provider**

```bash
curl -X POST http://localhost:3000/api/admin/providers \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "TNM_MPAMBA",
    "name": "TNM Test Provider",
    "apiUrl": "https://api.tnm.mw/v1",
    "enabled": true,
    "isDefault": false
  }'
```

**Verify:**

- ✅ Response status is 201
- ✅ Provider ID returned
- ✅ Provider appears in Providers page immediately
- ✅ Can edit the provider
- ✅ Delete button is **enabled** (not default)

**Step 2: Set as Default**

- [ ] Go to Providers page
- [ ] Click "Edit" on TNM Test Provider
- [ ] Check "Set as Default"
- [ ] Click "Save"
- [ ] Badge appears: "Default Provider"
- [ ] Delete button becomes **disabled** (grayed out)

**Step 3: Delete Attempt**

- [ ] Try to delete default provider
- [ ] Button should be disabled (cannot click)
- [ ] Hover shows tooltip: "Cannot delete default provider"
- [ ] Go to edit, uncheck "Set as Default", save
- [ ] Set other provider as default
- [ ] Now TNM provider can be deleted
- [ ] Click delete → confirmation dialog → "Yes"
- [ ] Provider removed from list

---

### Test 3: View Reconciliation Status

**Command:**

```bash
curl -X GET "http://localhost:3000/api/admin/providers/cmkitivur0003t0ognhh66vze/stats" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Output:**

```
✅ Status 200
✅ reconciliation.matched > 0
✅ reconciliation.unmatched = 0
✅ health.status = "HEALTHY"
```

**In UI:**

- Go to **Providers** page
- Look for provider card
- Should show:
  - ✅ Success Rate with percentage and green color
  - ✅ Transaction count
  - ✅ Volume amount in MWK
  - ✅ Green "HEALTHY" badge

---

### Test 4: Error Handling

**Test Invalid Phone Number:**

```
phoneNumber: "invalid123"
```

Expected: `❌ FAILED` with error "Invalid phone number format"

**Test Invalid Provider:**

```
providerId: "nonexistent_id"
```

Expected: `❌ FAILED` with error "Provider not found"

**Test Negative Amount:**

```
amount: -1000
```

Expected: `❌ FAILED` with error "Amount must be positive"

---

## Part 5: End-to-End Success Indicators

### ✅ System is Working When:

**Frontend:**

- [ ] Dashboard loads without errors
- [ ] All navigation items are clickable
- [ ] Sidebar links work properly
- [ ] No red errors in browser console
- [ ] Modal forms open/close smoothly
- [ ] Buttons show loading state while processing

**Backend:**

- [ ] `npm run dev` starts without errors
- [ ] `/api/health` returns 200 status
- [ ] All endpoints respond with proper JSON
- [ ] Auth token validation works
- [ ] Error messages are descriptive

**Database:**

- [ ] Prisma migrations completed
- [ ] Seeded data loaded (2 providers, test batches)
- [ ] Can query providers: `curl http://localhost:3000/api/admin/providers`

**Integration:**

- [ ] CSV upload → Batch created ✅
- [ ] Batch processing → Payments sent ✅
- [ ] Provider stats calculated ✅
- [ ] Reconciliation pending → matched ✅
- [ ] Reports generation works ✅

---

## Part 6: Quick Health Check Script

```bash
#!/bin/bash

echo "🔍 AMR System Health Check"
echo "=========================="

# 1. Backend running?
echo -n "Backend: "
curl -s http://localhost:3000/api/health > /dev/null && echo "✅ Running" || echo "❌ Down"

# 2. Frontend running?
echo -n "Frontend: "
curl -s http://localhost:5173 > /dev/null && echo "✅ Running" || echo "❌ Down"

# 3. Database connected?
echo -n "Database: "
curl -s -H "Authorization: Bearer YOUR_TOKEN" http://localhost:3000/api/admin/providers > /dev/null && echo "✅ Connected" || echo "❌ Failed"

# 4. Token valid?
echo -n "Authentication: "
if curl -s -w "%{http_code}" -o /dev/null -H "Authorization: Bearer YOUR_TOKEN" http://localhost:3000/api/admin/providers | grep -q "200"; then
  echo "✅ Valid"
else
  echo "❌ Invalid"
fi

echo "=========================="
echo "Check complete!"
```

---

## Part 7: Common Success Scenarios

### Scenario A: First-Time Setup

1. Backend starts on port 3000 ✅
2. Frontend starts on port 5173 ✅
3. Can login with test credentials ✅
4. See 2 providers on Providers page ✅
5. Dashboard shows 0 batches (fresh start) ✅

### Scenario B: Single Payment Processing

1. Upload 1-item CSV ✅
2. Batch created with status `UPLOADED` ✅
3. Click "Process Now" ✅
4. Status becomes `COMPLETED` ✅
5. Payment shows `SUCCESS` with transactionId ✅
6. Appears in Reports page ✅

### Scenario C: Bulk Batch (100+ items)

1. Upload 100-item CSV ✅
2. Batch processes in background ✅
3. Can see progress in UI ✅
4. Handles mixed success/failure gracefully ✅
5. Report shows breakdown (90% success, 10% failed) ✅

### Scenario D: Multi-Provider Setup

1. Create 2 additional providers ✅
2. Process batches with different providers ✅
3. Each provider tracks own stats ✅
4. Can filter reports by provider ✅
5. Reconciliation handles all providers ✅

---

## Success Criteria Summary

| Component               | Success Indicator                                               |
| ----------------------- | --------------------------------------------------------------- |
| **Backend API**         | All endpoints return 200-400 status codes with valid JSON       |
| **Frontend UI**         | All pages load, buttons work, forms validate, no console errors |
| **Database**            | Migrations complete, seed data loaded, queries return data      |
| **CSV Import**          | File parsed correctly, batches created with correct totals      |
| **Payment Processing**  | Items marked SUCCESS/FAILED with transactionIds or errors       |
| **Reconciliation**      | Matched items show CONFIRMED status in UI                       |
| **Provider Management** | Can CRUD providers, stats calculated accurately                 |
| **Authentication**      | Valid tokens grant access, invalid tokens return 401            |
| **Error Handling**      | Invalid input shows user-friendly error messages                |
| **Reporting**           | Can filter/export data, charts display correctly                |

Once all these are confirmed working, the system is **production-ready**! 🚀
