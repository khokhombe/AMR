# CSV Upload and Batch Processing Flow - Complete Guide

## Overview

The Airtel Money Reconciliation (AMR) platform has been updated with a complete CSV upload and batch processing workflow. This document explains the entire flow from file upload to payment processing.

---

## Architecture Diagram

```
User (Browser)
    ↓
Frontend (React)
    ├─→ BatchDetailPage.tsx
    ├─→ CsvImporterPage.tsx
    └─→ API Client
         ↓
Backend (Node.js + Express)
    ├─→ Controllers
    │   ├─ batchController.uploadFile()
    │   ├─ batchController.getBatchItems()
    │   └─ paymentController.processBatch()
    ├─→ Services
    │   ├─ batchService.uploadBatchFile()
    │   ├─ batchService.getBatchItems()
    │   ├─ paymentService.processBatch()
    │   └─ paymentService.getBatchPayments()
    ├─→ Database (PostgreSQL)
    │   ├─ Batch table
    │   ├─ BatchItem table
    │   └─ Payment table
```

---

## Database Schema

### Batch Model

- `id`: Unique identifier (CUID)
- `name`: Batch name
- `status`: DRAFT → UPLOADED → PROCESSING → COMPLETED/FAILED
- `totalCount`: Number of items in batch
- `successCount`: Successfully processed items
- `failureCount`: Failed items
- `createdAt`, `updatedAt`: Timestamps

### BatchItem Model

- `id`: Unique identifier
- `batchId`: FK to Batch
- `phoneNumber`: Recipient's phone number
- `amount`: Payment amount
- `reference`: Transaction reference
- `status`: PENDING → SENT → CONFIRMED (or ERROR)

### Payment Model

- `id`: Unique identifier
- `batchId`: FK to Batch
- `batchItemId`: FK to BatchItem
- `phoneNumber`: Recipient's phone number
- `amount`: Payment amount
- `status`: PENDING → SENT → CONFIRMED
- `transactionId`: Provider's transaction ID

---

## Complete User Flow

### 1. Create Batch (Frontend: CsvImporterPage)

```typescript
// User uploads CSV file
// Frontend creates a new batch
const batch = await apiClient.createBatch("Batch Name", "Description");
// Returns: { batch: { id, name, status: "DRAFT", ... } }
```

**Endpoint**: `POST /api/batches`
**Response**:

```json
{
  "status": "success",
  "data": {
    "batch": {
      "id": "clxxx...",
      "name": "Batch Name",
      "status": "DRAFT",
      "totalCount": 0
    }
  }
}
```

---

### 2. Upload CSV File (Frontend: BatchDetailPage)

```typescript
// User selects CSV file and clicks "Upload"
const file = new File([csvContent], "payments.csv", { type: "text/csv" });
const result = await apiClient.uploadBatchFile(batchId, file);
// Returns: { items: [...], errors: [...] }
```

**Endpoint**: `POST /api/batches/:id/upload`
**Request**: FormData with file
**Response**:

```json
{
  "status": "success",
  "data": {
    "items": [
      {
        "id": "item1",
        "batchId": "batch1",
        "phoneNumber": "265991234567",
        "amount": 5000,
        "reference": "REF-001",
        "status": "PENDING"
      }
    ],
    "errors": []
  }
}
```

**Backend Processing** (batchService.uploadBatchFile):

1. Validate batch exists and is in DRAFT status
2. Read CSV file
3. Parse CSV into records
4. Validate each record:
   - Check required fields (phoneNumber, amount)
   - Validate phone number format
   - Validate amount range (1-100,000 MWK)
5. Create BatchItem records in database
6. Update batch status to UPLOADED
7. Perform fraud detection on batch

---

### 3. View Batch Items (Frontend: BatchDetailPage)

After uploading, the page fetches and displays batch items:

```typescript
// Fetch batch items (for DRAFT/UPLOADED status)
const response = await apiClient.getBatchItems(batchId);
// Returns: { items: [...], total: X, page: 1, pages: 1 }
```

**Endpoint**: `GET /api/batches/:id/items?page=1&limit=50`
**Response**:

```json
{
  "status": "success",
  "data": {
    "items": [
      {
        "id": "item1",
        "phoneNumber": "265991234567",
        "amount": 5000,
        "reference": "REF-001",
        "status": "PENDING"
      }
    ],
    "total": 5,
    "page": 1,
    "pages": 1
  }
}
```

---

### 4. Process Batch (Frontend: BatchDetailPage)

```typescript
// User clicks "Process Batch Now"
await apiClient.processBatch(batchId);
// Processes all items in the batch
```

**Endpoint**: `POST /api/payments/process-batch/:batchId`
**Response**:

```json
{
  "status": "success",
  "data": {
    "processed": 5,
    "failed": 0
  }
}
```

**Backend Processing** (paymentService.processBatch):

1. Get batch with all items
2. Validate batch status is UPLOADED
3. Update batch status to PROCESSING
4. For each BatchItem:
   - Validate payment details
   - Create Payment record
   - Send to Airtel Money API
   - Update Payment status
5. Update batch with success/failure counts
6. Set final batch status (COMPLETED or FAILED)

---

### 5. View Batch Payments (Frontend: BatchDetailPage - after processing)

After processing, the page automatically fetches payments:

```typescript
// Fetch batch payments (for PROCESSING/COMPLETED status)
const response = await apiClient.getBatchPayments(batchId);
// Returns: { payments: [...], total: X, page: 1, pages: 1 }
```

**Endpoint**: `GET /api/payments/batch/:batchId?page=1&limit=50`
**Response**:

```json
{
  "status": "success",
  "data": {
    "payments": [
      {
        "id": "payment1",
        "phoneNumber": "265991234567",
        "amount": 5000,
        "status": "CONFIRMED",
        "transactionId": "TXN-12345",
        "createdAt": "2024-01-17T10:00:00Z"
      }
    ],
    "total": 5,
    "page": 1,
    "pages": 1
  }
}
```

---

## Status Transitions

### Batch Status Flow

```
DRAFT → UPLOADED → PROCESSING → COMPLETED
                              → FAILED
                              → CANCELLED
```

### BatchItem Status Flow

```
PENDING → SENT → CONFIRMED
              → ERROR
```

### Payment Status Flow

```
PENDING → SENT → CONFIRMED
              → ERROR
```

---

## API Endpoints

### Batch Management

| Method | Endpoint                  | Description       |
| ------ | ------------------------- | ----------------- |
| POST   | `/api/batches`            | Create new batch  |
| GET    | `/api/batches`            | List batches      |
| GET    | `/api/batches/:id`        | Get batch details |
| POST   | `/api/batches/:id/upload` | Upload CSV file   |
| GET    | `/api/batches/:id/items`  | Get batch items   |
| DELETE | `/api/batches/:id`        | Delete batch      |

### Payment Processing

| Method | Endpoint                               | Description         |
| ------ | -------------------------------------- | ------------------- |
| POST   | `/api/payments/process-batch/:batchId` | Process batch       |
| GET    | `/api/payments/batch/:batchId`         | Get batch payments  |
| GET    | `/api/payments/:id`                    | Get payment details |
| POST   | `/api/payments/:id/confirm`            | Confirm payment     |

---

## CSV File Format

Required columns:

- `phoneNumber` (or `phone`): Recipient's phone number
- `amount`: Payment amount in MWK
- `reference`: Optional transaction reference

Example:

```csv
phoneNumber,amount,reference
265991234567,5000,REF-001
265992234567,10000,REF-002
265993234567,7500,REF-003
```

---

## Error Handling

### Validation Errors

- Missing required fields
- Invalid phone number format
- Amount out of range
- Non-numeric amounts

### Processing Errors

- Network issues with payment provider
- Invalid credentials
- Rate limiting
- Provider timeout

All errors are logged and returned in the API response with appropriate HTTP status codes:

- `400`: Bad Request (validation error)
- `401`: Unauthorized
- `404`: Not Found
- `500`: Internal Server Error

---

## Frontend Components

### BatchDetailPage.tsx

- Displays batch details and statistics
- Upload CSV file form
- Process batch button
- Lists batch items/payments based on batch status
- Real-time status updates

### CsvImporterPage.tsx

- CSV file upload interface
- Client-side validation
- Drag-and-drop support
- Preview of parsed data
- Creates batch and uploads file in sequence

---

## Backend Services

### batchService

- `createBatch()`: Create new batch
- `getBatchById()`: Get batch with items
- `uploadBatchFile()`: Parse and store CSV items
- `getBatchItems()`: List items with pagination
- `getBatchStats()`: Get batch statistics

### paymentService

- `processBatch()`: Process all items in batch
- `processPaymentItem()`: Process single item
- `getBatchPayments()`: List payments with pagination
- `confirmPayment()`: Mark payment as confirmed

---

## Testing

### Manual Testing Steps

1. **Create Batch**
   - Go to `/import` page
   - Upload CSV file
   - Verify batch created with items

2. **View Batch Items**
   - Go to batch details page
   - Verify CSV items displayed in table
   - Check totalCount matches upload

3. **Process Batch**
   - Click "Process Batch Now" button
   - Verify batch status changes to PROCESSING
   - Verify payment records created

4. **View Results**
   - Check batch status is COMPLETED
   - View payment statuses
   - Verify transaction IDs assigned

### Automated Testing

Run the test script:

```bash
chmod +x test-api.sh
./test-api.sh
```

---

## Troubleshooting

### Issue: "No items uploaded yet"

- Verify CSV file has correct columns
- Check file size < 10MB
- Ensure batch is in DRAFT/UPLOADED status

### Issue: "Failed to process batch"

- Verify batch has items (totalCount > 0)
- Check batch status is UPLOADED
- Verify payment provider credentials are valid
- Check network connectivity

### Issue: "Items not showing in table"

- Browser DevTools → Network tab → check API response
- Verify batch ID in URL matches database
- Check authentication token is valid
- Ensure batch status is set correctly

---

## Database Queries

### Check batch items

```sql
SELECT * FROM "BatchItem" WHERE "batchId" = 'batch-id';
```

### Check payments

```sql
SELECT * FROM "Payment" WHERE "batchId" = 'batch-id';
```

### Check batch status

```sql
SELECT id, name, status, "totalCount", "successCount" FROM "Batch"
WHERE id = 'batch-id';
```

---

## Performance Considerations

- CSV files limited to 10MB
- Pagination: 50 items per page default
- Batch processing runs sequentially by default
- Consider async job queue for large batches (future enhancement)

---

## Security

- All endpoints require authentication
- Phone numbers are validated and normalized
- Amounts validated against limits
- Fraud detection performed on batch upload
- Audit logs record all operations
- Sensitive data encrypted in database

---

## Next Steps

1. ✅ CSV upload and validation
2. ✅ Batch item display
3. ✅ Batch processing
4. ⏳ Payment reconciliation
5. ⏳ Report generation
6. ⏳ Webhook handling
7. ⏳ Scheduled batch processing
