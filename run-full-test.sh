#!/bin/bash
set -e

API_URL="http://localhost:3000/api"
EMAIL="testuser-$(date +%s)@test.com"
PASSWORD="TestPass123!"
TOKEN=""
BATCH_ID=""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}CSV Upload & Batch Processing Test${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Step 1: Register user as ADMIN (required for batch processing)
echo -e "${BLUE}Step 1: Registering test user as ADMIN...${NC}"
REGISTER=$(curl -s -X POST "$API_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"$EMAIL\",
    \"password\": \"$PASSWORD\",
    \"firstName\": \"Test\",
    \"lastName\": \"Admin\",
    \"role\": \"ADMIN\"
  }")

echo "Response: $REGISTER" | jq . 2>/dev/null || echo "$REGISTER"

TOKEN=$(echo "$REGISTER" | jq -r '.data.token // empty' 2>/dev/null || true)

if [ -z "$TOKEN" ] || [ "$TOKEN" = "null" ]; then
  echo -e "${RED}❌ Failed to register, trying login...${NC}"
  LOGIN=$(curl -s -X POST "$API_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{
      \"email\": \"$EMAIL\",
      \"password\": \"$PASSWORD\"
    }")
  TOKEN=$(echo "$LOGIN" | jq -r '.data.token // empty' 2>/dev/null || true)
fi

if [ -z "$TOKEN" ] || [ "$TOKEN" = "null" ]; then
  echo -e "${RED}❌ Failed to get auth token${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Got token${NC}\n"

# Step 2: Create batch
echo -e "${BLUE}Step 2: Creating batch...${NC}"
BATCH=$(curl -s -X POST "$API_URL/batches" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"name\": \"Test Batch $(date +%s)\",
    \"description\": \"CSV test from script\"
  }")

echo "Response: $BATCH" | jq . 2>/dev/null || echo "$BATCH"

BATCH_ID=$(echo "$BATCH" | jq -r '.data.batch.id // .data.id // empty' 2>/dev/null || true)

if [ -z "$BATCH_ID" ] || [ "$BATCH_ID" = "null" ]; then
  echo -e "${RED}❌ Failed to create batch${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Batch created: $BATCH_ID${NC}\n"

# Step 3: Create and upload CSV
echo -e "${BLUE}Step 3: Uploading CSV file...${NC}"
CSV_FILE="/tmp/test-batch-$BATCH_ID.csv"
cat > "$CSV_FILE" << 'EOF'
phoneNumber,amount,reference
265991234567,5000,TEST-REF-001
265992234567,10000,TEST-REF-002
265993234567,7500,TEST-REF-003
265994234567,12000,TEST-REF-004
265995234567,8500,TEST-REF-005
EOF

echo "CSV Content:"
cat "$CSV_FILE"
echo ""

UPLOAD=$(curl -s -X POST "$API_URL/batches/$BATCH_ID/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@$CSV_FILE")

echo "Response: $UPLOAD" | jq . 2>/dev/null || echo "$UPLOAD"

ITEM_COUNT=$(echo "$UPLOAD" | jq '.data.items | length // 0' 2>/dev/null || true)

if [ "$ITEM_COUNT" -eq 0 ]; then
  echo -e "${RED}❌ No items created from CSV${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Uploaded $ITEM_COUNT items${NC}\n"

# Step 4: Get batch items
echo -e "${BLUE}Step 4: Fetching batch items...${NC}"
ITEMS=$(curl -s -X GET "$API_URL/batches/$BATCH_ID/items" \
  -H "Authorization: Bearer $TOKEN")

echo "Response:" 
echo "$ITEMS" | jq . 2>/dev/null || echo "$ITEMS"

ITEMS_COUNT=$(echo "$ITEMS" | jq '.data.items | length // 0' 2>/dev/null || true)

if [ "$ITEMS_COUNT" -eq 0 ]; then
  echo -e "${RED}❌ Failed to fetch items${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Retrieved $ITEMS_COUNT items${NC}\n"

# Step 5: Get batch details
echo -e "${BLUE}Step 5: Checking batch status...${NC}"
BATCH_DETAIL=$(curl -s -X GET "$API_URL/batches/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "Response:"
echo "$BATCH_DETAIL" | jq . 2>/dev/null || echo "$BATCH_DETAIL"

STATUS=$(echo "$BATCH_DETAIL" | jq -r '.data.status // .status // empty' 2>/dev/null || true)
TOTAL=$(echo "$BATCH_DETAIL" | jq -r '.data.totalCount // .totalCount // 0' 2>/dev/null || true)

echo -e "${GREEN}✅ Batch status: $STATUS, Total items: $TOTAL${NC}\n"

# Step 6: Process batch
echo -e "${BLUE}Step 6: Processing batch...${NC}"
PROCESS=$(curl -s -X POST "$API_URL/payments/process-batch/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "Response:"
echo "$PROCESS" | jq . 2>/dev/null || echo "$PROCESS"

PROCESSED=$(echo "$PROCESS" | jq '.data.processed // 0' 2>/dev/null || true)

echo -e "${GREEN}✅ Processed $PROCESSED items${NC}\n"

# Step 7: Get batch payments
echo -e "${BLUE}Step 7: Fetching batch payments...${NC}"
PAYMENTS=$(curl -s -X GET "$API_URL/payments/batch/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "Response:"
echo "$PAYMENTS" | jq . 2>/dev/null || echo "$PAYMENTS"

PAYMENT_COUNT=$(echo "$PAYMENTS" | jq '.data.payments | length // 0' 2>/dev/null || true)

if [ "$PAYMENT_COUNT" -eq 0 ]; then
  echo -e "${RED}⚠️ No payments found${NC}"
else
  echo -e "${GREEN}✅ Retrieved $PAYMENT_COUNT payments${NC}\n"
fi

# Step 8: Final batch status
echo -e "${BLUE}Step 8: Final batch status...${NC}"
BATCH_FINAL=$(curl -s -X GET "$API_URL/batches/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "Response:"
echo "$BATCH_FINAL" | jq . 2>/dev/null || echo "$BATCH_FINAL"

FINAL_STATUS=$(echo "$BATCH_FINAL" | jq -r '.data.status // .status // empty' 2>/dev/null || true)
FINAL_SUCCESS=$(echo "$BATCH_FINAL" | jq -r '.data.successCount // .successCount // 0' 2>/dev/null || true)
FINAL_FAIL=$(echo "$BATCH_FINAL" | jq -r '.data.failureCount // .failureCount // 0' 2>/dev/null || true)

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✅ TEST COMPLETED SUCCESSFULLY${NC}"
echo -e "${GREEN}========================================${NC}"
echo "Batch ID: $BATCH_ID"
echo "Final Status: $FINAL_STATUS"
echo "Success Count: $FINAL_SUCCESS"
echo "Failure Count: $FINAL_FAIL"
echo "Total Items: $TOTAL"
echo -e "${GREEN}========================================${NC}\n"

# Cleanup
rm -f "$CSV_FILE"
