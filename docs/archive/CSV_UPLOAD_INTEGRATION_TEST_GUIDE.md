# CSV Upload & Batch Processing - Integration Test Guide

## Overview

This guide provides step-by-step instructions to test the complete CSV upload and batch processing flow.

---

## Prerequisites

- Backend running on http://localhost:3000
- Frontend running on http://localhost:5173
- PostgreSQL container running
- Valid user account (register if needed)

---

## Test Scenario 1: Upload CSV and View Items

### Steps

1. **Navigate to Import Page**

   ```
   http://localhost:5173/import
   ```

2. **Create Test CSV File**
   Copy the following to a file named `test-payments.csv`:

   ```csv
   phoneNumber,amount,reference
   265991234567,5000,BATCH-001-REF-001
   265992234567,10000,BATCH-001-REF-002
   265993234567,7500,BATCH-001-REF-003
   265994234567,12000,BATCH-001-REF-004
   265995234567,8500,BATCH-001-REF-005
   ```

3. **Upload CSV**
   - Click on the upload area or drag-and-drop the file
   - Wait for validation to complete
   - Click "Import"

4. **Verify Batch Created**
   - You should be redirected to batch details page
   - URL should be `/batches/{batch-id}`
   - Status should show "UPLOADED"
   - Total Items count should show 5
   - Current Processed count should show 0

5. **Verify Items Display**
   - Scroll down to "Payment Items" section
   - Should see a table with 5 rows
   - Columns: Phone Number, Amount, Reference, Status
   - All items should have status "PENDING"

### Expected Results ✅

- Batch created successfully
- 5 BatchItems inserted into database
- Items visible in table
- Status shows UPLOADED
- Item count shows 5

---

## Test Scenario 2: Process Batch

### Steps

1. **From Batch Detail Page**
   - Click "Process Batch Now" button
   - Wait for processing to complete (should take a few seconds)

2. **Verify Processing Started**
   - Button should show loading spinner with "Processing..."

3. **Verify Processing Complete**
   - Status should change to "COMPLETED"
   - Processed count should increase
   - Table should update to show payment records

4. **Verify Payment Records**
   - Check that Payments were created in database
   - Each Payment should have a transaction ID
   - Status should be CONFIRMED (in test/mock mode)

### Expected Results ✅

- Batch status changes to PROCESSING
- Batch status changes to COMPLETED
- Success count increases to 5
- Payment records created
- Items/Payments table updates

---

## Test Scenario 3: Verify Database State

### Using Prisma Studio

1. **Open Prisma Studio**

   ```bash
   cd backend
   npm run prisma:studio
   ```

   Opens at http://localhost:5555

2. **Check Batch Table**
   - Find your batch by creation date
   - Verify:
     - `status` = "COMPLETED"
     - `totalCount` = 5
     - `successCount` = 5
     - `failureCount` = 0

3. **Check BatchItem Table**
   - Filter by `batchId` = your batch ID
   - Should see 5 items
   - Verify columns:
     - `phoneNumber` matches CSV
     - `amount` matches CSV
     - `reference` matches CSV
     - `status` = "PENDING"

4. **Check Payment Table**
   - Filter by `batchId` = your batch ID
   - Should see 5 payments
   - Verify columns:
     - `phoneNumber` matches BatchItem
     - `amount` matches BatchItem
     - `status` = "CONFIRMED" (or SENT in mock mode)
     - `transactionId` is set

### Expected Results ✅

- Batch record exists with correct counts
- 5 BatchItem records created
- 5 Payment records created
- All relationships properly established

---

## Test Scenario 4: Error Handling

### Test 4A: Invalid Phone Numbers

1. **Create CSV with invalid phone numbers**

   ```csv
   phoneNumber,amount,reference
   invalid,5000,REF-001
   265991234567,5000,REF-002
   ```

2. **Upload CSV**
   - Should show validation error for first row
   - Second row should be accepted
   - Only 1 item should be created

### Test 4B: Invalid Amounts

1. **Create CSV with invalid amounts**

   ```csv
   phoneNumber,amount,reference
   265991234567,abc,REF-001
   265992234567,5000,REF-002
   ```

2. **Upload CSV**
   - Should show validation error for first row
   - Only 1 item should be created

### Test 4C: Missing Fields

1. **Create CSV with missing amount**

   ```csv
   phoneNumber,reference
   265991234567,REF-001
   ```

2. **Upload CSV**
   - Should show validation error
   - No items should be created

### Expected Results ✅

- Validation errors displayed to user
- Invalid rows skipped
- Valid rows processed
- Error details provided

---

## Test Scenario 5: API Testing with cURL

### Step 1: Register/Login

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@example.com",
    "password": "TestPassword123!",
    "firstName": "Test",
    "lastName": "User"
  }'
```

Save the returned token.

### Step 2: Create Batch

```bash
TOKEN="your-token-here"
curl -X POST http://localhost:3000/api/batches \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "name": "API Test Batch",
    "description": "Test via curl"
  }'
```

Save the returned `id`.

### Step 3: Upload CSV

```bash
BATCH_ID="your-batch-id"
curl -X POST http://localhost:3000/api/batches/$BATCH_ID/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@test-payments.csv"
```

### Step 4: Get Batch Items

```bash
curl -X GET "http://localhost:3000/api/batches/$BATCH_ID/items" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

Verify response includes items array with 5 items.

### Step 5: Process Batch

```bash
curl -X POST http://localhost:3000/api/payments/process-batch/$BATCH_ID \
  -H "Authorization: Bearer $TOKEN"
```

### Step 6: Get Batch Payments

```bash
curl -X GET "http://localhost:3000/api/payments/batch/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

Verify response includes payments array.

### Expected Results ✅

- All API endpoints return 200 OK
- Response data matches expected structure
- Payments array contains payment records

---

## Test Scenario 6: Large CSV

### Steps

1. **Create large CSV with 1000 rows**
   - Generate CSV with phone numbers, amounts, references
   - File size should be ~50KB

2. **Upload and measure performance**
   - Record upload time
   - Record processing time
   - Monitor memory usage in backend

3. **Verify all items processed**
   - Check totalCount = 1000
   - Check successCount = 1000

### Expected Results ✅

- Upload completes within reasonable time (<30s)
- Processing completes successfully
- No timeout errors
- All 1000 items processed

---

## Troubleshooting

### Issue: "No items uploaded yet"

- Check batch status is UPLOADED (not DRAFT)
- Verify totalCount > 0
- Check browser DevTools → Network → `/api/batches/:id/items` response
- Check database: `SELECT COUNT(*) FROM "BatchItem" WHERE "batchId" = '...'`

### Issue: "Failed to process batch"

- Verify batch status is UPLOADED
- Check totalCount > 0
- Check backend logs for errors
- Verify payment provider is configured

### Issue: Items in table but no payment records

- Check batch status changed to COMPLETED
- Verify processBatch endpoint was called
- Check database: `SELECT COUNT(*) FROM "Payment" WHERE "batchId" = '...'`

### Issue: Payment records exist but not showing in table

- Check batch status is COMPLETED/PROCESSING
- Verify API response format matches expectations
- Clear browser cache and reload

---

## Database Cleanup

To clean up test data between test runs:

```sql
-- Delete payments for batch
DELETE FROM "Payment" WHERE "batchId" = '...';

-- Delete batch items
DELETE FROM "BatchItem" WHERE "batchId" = '...';

-- Delete batch
DELETE FROM "Batch" WHERE id = '...';
```

Or use Prisma Studio UI to delete records.

---

## Performance Benchmarks

Expected metrics:

| Operation                   | Time   |
| --------------------------- | ------ |
| CSV upload (100 items)      | <2s    |
| CSV upload (1000 items)     | <10s   |
| Process batch (100 items)   | <5s    |
| Process batch (1000 items)  | <30s   |
| View items (50 per page)    | <500ms |
| View payments (50 per page) | <500ms |

---

## Automation Testing

To run automated tests:

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

Current test coverage:

- ✅ CSV parsing and validation
- ✅ Batch creation
- ✅ Item upload and creation
- ✅ Batch processing
- ⏳ Payment reconciliation (future)
- ⏳ Webhook handling (future)

---

## Monitoring

### Backend Logs

Watch for:

- CSV parsing errors
- Validation failures
- Payment processing errors
- Fraud detection alerts

### Frontend Console

Watch for:

- API call failures
- State management issues
- React errors
- Network timeouts

### Database

Monitor:

- Table growth
- Index performance
- Query execution time

---

## Success Criteria Checklist

- [ ] CSV file uploaded successfully
- [ ] BatchItems created in database
- [ ] Items display in table
- [ ] Batch status shows UPLOADED
- [ ] Item count shows correct total
- [ ] Process button clickable
- [ ] Batch processes without errors
- [ ] Payment records created
- [ ] Batch status shows COMPLETED
- [ ] Success count updated correctly
- [ ] Payment table displays results
- [ ] All 5 test items processed successfully

---

## Next Test Runs

After successful completion, test:

1. **Reconciliation Flow** - Compare sent vs confirmed
2. **Report Generation** - Export results to Excel/PDF
3. **Error Retry** - Re-send failed payments
4. **Webhook Handling** - Receive payment confirmations
5. **Analytics Dashboard** - View metrics and trends
