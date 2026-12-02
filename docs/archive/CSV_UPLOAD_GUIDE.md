# CSV Upload - Format & Error Handling Guide

## ✅ Correct CSV Format

### Required Columns

Your CSV **must** have these exact column headers:

```
phone,amount,recipientName,description
```

**Note:**

- The backend accepts **both** `phone` and `phoneNumber` column names for flexibility
- The `reference` field is **optional** - if not provided, it will be auto-generated
- All other columns are **required**

### Column Details

| Column          | Type   | Required | Rules                                        | Example        |
| --------------- | ------ | -------- | -------------------------------------------- | -------------- |
| `phone`         | String | Yes      | Malawi format: 265XXXXXXXXX or +265XXXXXXXXX | 265888123456   |
| `amount`        | Number | Yes      | Positive integer (MWK)                       | 5000           |
| `recipientName` | String | Yes      | Person's full name                           | John Banda     |
| `description`   | String | Yes      | Payment purpose/notes                        | January Salary |
| `reference`     | String | No       | Optional unique identifier (auto-generated)  | PAY-001        |

### Example - Valid CSV

```csv
phone,amount,recipientName,description
265888123456,5000,John Banda,January Salary
265888654321,3500,Jane Mbewe,Freelance Payment
265877123456,2000,Peter Chikwanda,Bonus Payment
```

---

## ❌ Common Errors & Solutions

### Error 1: Wrong Column Names

**What you might see:**

```
Missing required field: phone
Missing required field: reference
```

### Error 1: Wrong Column Names

**What you might see:**

```
Missing required field: phone
Missing required field: amount
```

**Problem:**

```csv
phoneNumber,amount,description,recipientName  ❌ WRONG (column names incorrect)
```

**Solution:**

```csv
phone,amount,recipientName,description  ✅ CORRECT
```

OR

```csv
phoneNumber,amount,recipientName,description  ✅ ALSO CORRECT (alternative column name)
```

---

### Error 2: Missing Reference Field (NOW FIXED ✅)

**What you might have seen before:**

```
Missing required field: reference
```

**This is now FIXED!** The `reference` field is optional and will be auto-generated if not provided.

Your CSV can now be as simple as:

```csv
phone,amount,recipientName,description
265888123456,5000,John Banda,Salary
265888654321,3500,Jane Mbewe,Freelance
```

No need to provide a `reference` column anymore ✅

---

### Error 3: Invalid Phone Number

**What you might see:**

```
Invalid phone number format
```

**Problem:**

```csv
phone,amount,recipientName,description
invalid-phone,5000,John Banda,Salary  ❌ WRONG
12345,5000,John Banda,Salary  ❌ WRONG (too short)
```

**Solution:**

```csv
phone,amount,recipientName,description
265888123456,5000,John Banda,Salary  ✅ CORRECT
+265888123456,5000,John Banda,Salary  ✅ ALSO CORRECT
```

---

### Error 3: Invalid Amount

**What you might see:**

```
Amount must be a positive number
```

**Problem:**

```csv
phone,amount,recipientName,description
265888123456,-1000,John Banda,Salary  ❌ NEGATIVE
265888123456,0,John Banda,Salary      ❌ ZERO
265888123456,abc,John Banda,Salary    ❌ NOT A NUMBER
```

**Solution:**

```csv
phone,amount,recipientName,description
265888123456,5000,John Banda,Salary  ✅ CORRECT
265888123456,10500,John Banda,Salary  ✅ CORRECT
```

---

### Error 4: Missing Required Fields

**What you might see:**

```
Missing required field: phone
Missing required field: amount
Missing required field: recipientName
```

**Problem:**

```csv
phone,amount,recipientName,description
265888123456,,John Banda,Salary      ❌ MISSING AMOUNT
265888123456,5000,,Salary            ❌ MISSING NAME
,5000,John Banda,Salary              ❌ MISSING PHONE
```

**Solution:**

```csv
phone,amount,recipientName,description
265888123456,5000,John Banda,Salary  ✅ ALL FIELDS PRESENT
```

---

## 🧪 Test Your CSV

### Option 1: Use Pre-made Test Files

Small batch (5 payments):

```bash
sample-data/test-payments-small.csv
```

Medium batch (49 payments):

```bash
sample-data/test-payments-medium-fixed.csv
```

Validation test (5 with errors):

```bash
sample-data/test-payments-validation.csv
```

### Option 2: Create Your Own

1. **Open Excel or Google Sheets**
2. **Create 4 columns:**
   - A1: `phone`
   - B1: `amount`
   - C1: `recipientName`
   - D1: `description`
3. **Add your data:**
   - A2: `265888123456`
   - B2: `5000`
   - C2: `John Banda`
   - D2: `January Salary`
4. **Export as CSV**
5. **Upload to AMR**

### Option 3: Validate Before Upload

Use this bash script to validate your CSV:

```bash
#!/bin/bash
# validate-csv.sh

CSV_FILE="$1"

if [ ! -f "$CSV_FILE" ]; then
  echo "❌ File not found: $CSV_FILE"
  exit 1
fi

# Check headers
HEADERS=$(head -1 "$CSV_FILE")
if [[ "$HEADERS" != "phone,amount,recipientName,description" ]]; then
  echo "❌ Wrong headers. Expected: phone,amount,recipientName,description"
  echo "   Got: $HEADERS"
  exit 1
fi

# Count rows
ROWS=$(wc -l < "$CSV_FILE")
ROWS=$((ROWS - 1))  # Subtract header
echo "✅ File format correct"
echo "✅ Total rows: $ROWS"

# Check for blank lines
if grep -q '^$' "$CSV_FILE"; then
  echo "⚠️  Warning: File contains blank lines"
fi

echo "✅ CSV is ready for upload!"
```

**Usage:**

```bash
./validate-csv.sh your-file.csv
```

---

## 🚀 How to Upload

### Step 1: Click "Import CSV"

- Go to Dashboard
- Click the **"Import CSV"** button

### Step 2: Select File

- Choose your CSV file from your computer
- System shows preview of first few rows

### Step 3: Review

- Check the preview matches your data
- See validation results:
  - 🟢 Green = Valid rows
  - 🔴 Red = Rows with errors
- See error details for each problem

### Step 4: Upload or Fix

- **If all valid:** Click **"Upload Batch"**
- **If errors:** Click **"Download Report"** to see issues, then fix and re-upload

### Step 5: Process

- Batch appears with status `UPLOADED`
- Click **"Process Now"** to send payments

---

## 📊 What Success Looks Like

### Valid Upload

```
Total Rows:    49
Valid Rows:    49
Errors:        0
Duration:      < 1 minute

Processing Statistics:
  Recipients:    49
  Total Amount:  MWK 615.2K
  Success Rate:  100%
```

**Result:** ✅ All 49 rows processed

### Partial Upload (Some Errors)

```
Total Rows:    50
Valid Rows:    45
Errors:        5
Duration:      < 1 minute

Processing Statistics:
  Recipients:    45
  Total Amount:  MWK 225.5K
  Success Rate:  90%
```

**Result:** ✅ 45 rows processed, 5 with errors (shown in red)

### Failed Upload (All Errors)

```
Total Rows:    49
Valid Rows:    0
Errors:        49
Duration:      < 1 minute

Processing Statistics:
  Recipients:    0
  Total Amount:  MWK 0.0M
  Success Rate:  0%

98 Issues Found
```

**Result:** ❌ No rows valid (check column headers and phone format)

---

## 🔧 Troubleshooting

### Q: I see "Valid Rows: 0" with "98 Issues Found"

**A:** Your CSV headers are wrong. Must be exactly: `phone,amount,recipientName,description`

### Q: Some rows show errors but others are valid

**A:** Check individual rows for:

- Invalid phone numbers (not 265XXXXXXXXX format)
- Negative or zero amounts
- Missing required fields

### Q: How do I fix and re-upload?

**A:**

1. Download the error report (shows which rows failed)
2. Fix the problematic rows in your CSV
3. Re-upload the corrected file

### Q: Do I need to include a reference field?

**A:** No! The `reference` field is **optional** and will be auto-generated if not provided. You can skip it entirely.

### Q: What columns are absolutely required?

**A:** Only these 4 columns are required:

- `phone` or `phoneNumber` (at least one)
- `amount`
- `recipientName`
- `description`

All others are optional.

### Q: What's the maximum file size?

**A:** Up to 10,000 rows per batch (CSVs up to ~500KB)

---

## ✅ Pre-Upload Checklist

Before uploading your CSV, verify:

- [ ] Column headers: `phone,amount,recipientName,description`
- [ ] Phone numbers: 265XXXXXXXXX format (12 digits)
- [ ] Amount: Positive integers only (no decimals, no negative)
- [ ] Names: Non-empty, actual names
- [ ] Description: Non-empty (use "-" if blank)
- [ ] No blank rows between data
- [ ] File saved as CSV (not Excel/XLSX)
- [ ] No special characters in phone numbers

---

## Sample Files Ready to Use

Located in `/sample-data/`:

### test-payments-small.csv

✅ **5 valid payments**

- All rows valid
- Total: MWK 22.2K
- Great for testing basic flow

### test-payments-medium-fixed.csv

✅ **49 valid payments**

- All rows valid
- Total: MWK 615.2K
- Great for testing bulk processing

### test-payments-validation.csv

❌ **5 rows with intentional errors**

- 1 invalid phone
- 1 negative amount
- 1 zero amount
- 1 short number
- 1 valid (for comparison)
- Great for testing error handling

---

## 🎯 Next Steps

1. **Try small batch first:** `test-payments-small.csv`
2. **Verify it uploads:** Should show 5 valid rows, 0 errors
3. **Process the batch:** Click "Process Now"
4. **Check results:** See updated provider stats
5. **Try larger batch:** `test-payments-medium-fixed.csv`
6. **Test validation:** Upload `test-payments-validation.csv` to see error handling

Your system is ready! 🚀
