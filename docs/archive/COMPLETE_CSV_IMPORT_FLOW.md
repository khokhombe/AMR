# Complete CSV Import Flow - End to End

## 🎯 Overview

The CSV import process has **3 main stages**: Upload → Validate → Import

---

## Stage 1: Upload (Step 1)

### User Action

- **Go to:** Dashboard → "Import CSV" (left sidebar)
- **Action:** Drag & drop CSV file OR click "Select File" button
- **Validation:** File must be `.csv` format, max 10MB

### What Happens

1. Frontend reads the file
2. **Frontend validates CSV** by sending to `/csv/validate` endpoint
3. Shows validation results (errors, warnings, statistics)

### Success Condition

- Valid CSV format
- All required columns present: `phone`, `amount`, `recipientName`, `description`
- File ready for preview

---

## Stage 2: Preview & Review (Step 2-3)

### Preview Step (Step 2)

Shows:

- ✅ Total rows in file
- ✅ Valid rows count
- ✅ Error rows count
- ✅ Processing statistics:
  - Recipients (unique)
  - Total amount (MWK)
  - Success rate
- ❌ Any validation errors with suggestions
- 📥 Option to download error report

### Review Step (Step 3)

Shows final summary:

- File name
- Number of payments
- Recipient count
- Total amount

**This is where the "Import Now" button is** ✅

---

## Stage 3: Import (The Complete Flow)

### What "Import Now" Does

When user clicks "Import Now", the frontend executes these steps:

#### Step 1️⃣: Create Batch

```
POST /api/batches
{
  "name": "Batch 1/18/2026, 2:45 PM",
  "description": "CSV Import: test-payments-medium-fixed.csv"
}
```

**Response:**

```json
{
  "data": {
    "id": "batch_12345",
    "status": "DRAFT",
    "totalCount": 0,
    "successCount": 0,
    "failureCount": 0
  }
}
```

#### Step 2️⃣: Upload CSV to Batch

```
POST /api/batches/{batchId}/upload
Content-Type: multipart/form-data

file: test-payments-medium-fixed.csv
```

**Backend Processing:**

1. Reads the CSV file
2. Parses each row
3. **Validates phone/amount** using payment validation service
4. **Creates BatchItem records** in database (one per payment)
5. Updates batch status to `UPLOADED`
6. Calculates fraud risk score
7. Returns upload summary

**Response:**

```json
{
  "data": {
    "uploadedItems": 49,
    "totalCount": 49,
    "errors": [],
    "warnings": []
  }
}
```

#### Step 3️⃣: Redirect to Batch Details

Frontend navigates to `/batches/{batchId}` to show the uploaded batch with:

- ✅ 49 items loaded
- Status: `UPLOADED` (ready to process)
- Preview of first few payments
- "Process Now" button to send payments

---

## Complete Data Flow Diagram

```
┌─────────────────────────────────────────────────────────┐
│  User Browser (Frontend)                                │
└─────────────────────────────────────────────────────────┘
             │
             │ 1. User selects CSV file
             ▼
┌─────────────────────────────────────────────────────────┐
│  CsvImporterPage.tsx                                    │
│  - handleFile() reads file                              │
│  - validateCsv() sends to backend                       │
│  - Shows validation results in UI                       │
└─────────────────────────────────────────────────────────┘
             │
             │ POST /csv/validate
             ▼
┌─────────────────────────────────────────────────────────┐
│  Backend: CSV Validator Service                         │
│  - Parses CSV                                           │
│  - Validates columns (phone, amount, etc.)              │
│  - Checks phone format, amount validation               │
│  - Returns errors/warnings                              │
└─────────────────────────────────────────────────────────┘
             │
             │ Returns validation result
             ▼
┌─────────────────────────────────────────────────────────┐
│  User sees Preview with validation results              │
│  - 0 errors ✅ → "Proceed to Review" button enabled     │
│  - Click "Proceed to Review" → Step 3                   │
└─────────────────────────────────────────────────────────┘
             │
             │ User clicks "Import Now"
             ▼
┌─────────────────────────────────────────────────────────┐
│  handleImport() in CsvImporterPage.tsx                  │
│  Step 1: POST /api/batches → Create batch              │
│  Step 2: POST /api/batches/{id}/upload → Upload CSV     │
│  Step 3: window.location.href = /batches/{id}          │
└─────────────────────────────────────────────────────────┘
             │
             │ Create Batch Response
             ▼
┌─────────────────────────────────────────────────────────┐
│  Backend: Batch Controller                              │
│  - Creates Batch record (status: DRAFT)                │
│  - Returns batchId                                      │
└─────────────────────────────────────────────────────────┘
             │
             │ Upload CSV Response
             ▼
┌─────────────────────────────────────────────────────────┐
│  Backend: Batch Service                                 │
│  uploadBatchFile(batchId, filePath)                     │
│  1. Parse CSV                                           │
│  2. For each row:                                       │
│     - Validate phone (supports phone & phoneNumber)     │
│     - Validate amount (positive integer)                │
│     - Create BatchItem in DB                            │
│  3. Set batch status to UPLOADED                        │
│  4. Return upload summary                               │
└─────────────────────────────────────────────────────────┘
             │
             │ Redirect to Batch Details
             ▼
┌─────────────────────────────────────────────────────────┐
│  BatchDetailPage.tsx                                    │
│  - Fetches batch with items                             │
│  - Shows: Name, Status (UPLOADED), Items (49)           │
│  - Shows "Process Now" button                           │
│  - Shows payment list                                   │
└─────────────────────────────────────────────────────────┘
             │
             │ User clicks "Process Now"
             ▼
┌─────────────────────────────────────────────────────────┐
│  Payment Processing Begins                              │
│  For each item:                                         │
│  1. Validate payment                                    │
│  2. Check fraud score                                   │
│  3. Send to Airtel Money Gateway                        │
│  4. Record result (SUCCESS/FAILED)                      │
│  5. Update stats                                        │
└─────────────────────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────────┐
│  Batch Completion                                       │
│  Status → COMPLETED/FAILED                              │
│  Stats updated:                                         │
│  - successCount: number processed successfully          │
│  - failureCount: number that failed                     │
│  - Last 24h stats updated on Providers page             │
└─────────────────────────────────────────────────────────┘
```

---

## API Endpoints Used

| Step | Endpoint                       | Method | Purpose                       |
| ---- | ------------------------------ | ------ | ----------------------------- |
| 1    | `/csv/validate`                | POST   | Validate CSV format & content |
| 2    | `/batches`                     | POST   | Create new batch              |
| 3    | `/batches/{id}/upload`         | POST   | Upload CSV file to batch      |
| 4    | `/payments/process-batch/{id}` | POST   | Process all payments in batch |

---

## Expected User Experience

### ✅ Success Flow (0 errors)

1. ✅ Upload CSV
2. ✅ See "Ready to Import - Your CSV file is valid"
3. ✅ Click "Proceed to Review"
4. ✅ See import summary with 49 payments
5. ✅ Click "Import Now"
6. ✅ Redirected to batch details page
7. ✅ See "49 items uploaded" with status UPLOADED
8. ✅ Click "Process Now"
9. ✅ Watch payments process
10. ✅ Stats update on Providers page when done

### ❌ Error Flow (with errors)

1. ❌ Upload CSV
2. ❌ See errors (e.g., "Missing required field: phone")
3. ❌ "Proceed to Review" button disabled
4. ✅ Option: "Download Report" to see all errors
5. ✅ Fix errors in Excel/Sheets
6. ✅ Upload corrected CSV
7. ✅ Continue with success flow

---

## Recent Fix (Today)

### Issue

"Import Now" button was not functional - no click handler attached.

### Solution

Added `handleImport()` function that:

1. Creates batch via API
2. Uploads CSV file to batch
3. Redirects to batch details

### Files Modified

- `frontend/src/pages/CsvImporterPage.tsx`
  - Added `handleImport()` async function
  - Connected button to handler with `onClick={handleImport}`
  - Added loading state and error handling

---

## Testing the Complete Flow

### Test Scenario 1: Small Batch (5 items)

```
1. Upload: sample-data/test-payments-small.csv
2. Expected: 5 valid rows, 0 errors
3. Import: Click "Import Now"
4. Result: Redirected to batch with 5 items
5. Process: Click "Process Now"
6. Expected: 5 payments sent to Airtel
```

### Test Scenario 2: Medium Batch (49 items)

```
1. Upload: sample-data/test-payments-medium-fixed.csv
2. Expected: 49 valid rows, 0 errors
3. Import: Click "Import Now"
4. Result: Redirected to batch with 49 items
5. Process: Click "Process Now"
6. Expected: 49 payments sent to Airtel
7. Verify: Provider stats show 49 new transactions
```

### Test Scenario 3: With Errors

```
1. Upload: sample-data/test-payments-validation.csv
2. Expected: Some rows valid, some with errors
3. Review: See error details
4. Fix: Download report, fix in Excel
5. Re-upload: Fixed CSV
6. Result: All rows now valid
7. Import: Proceed normally
```

---

## Summary

The complete CSV import flow now works end-to-end:

- ✅ Upload CSV file
- ✅ Validate format and content
- ✅ Review validation results
- ✅ **Import Now** creates batch and uploads items
- ✅ Redirects to batch details
- ✅ Ready to process payments

**Status**: Ready for testing! 🚀
