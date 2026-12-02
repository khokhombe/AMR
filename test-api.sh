#!/bin/bash

# Test script for AMR CSV upload and batch processing

API_URL="http://localhost:3000/api"
TOKEN="" # Will be set after login

echo "🧪 Testing Airtel Money Reconciliation API"
echo "==========================================="

# Step 1: Register/Login
echo -e "\n1️⃣  Registering test user..."
REGISTER_RESPONSE=$(curl -s -X POST "$API_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!",
    "firstName": "Test",
    "lastName": "User"
  }')

echo "Register response: $REGISTER_RESPONSE"

# Try to extract token from response
TOKEN=$(echo "$REGISTER_RESPONSE" | grep -o '"token":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "Registration might have failed. Trying login..."
  LOGIN_RESPONSE=$(curl -s -X POST "$API_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d '{
      "email": "test@example.com",
      "password": "TestPassword123!"
    }')
  TOKEN=$(echo "$LOGIN_RESPONSE" | grep -o '"token":"[^"]*"' | head -1 | cut -d'"' -f4)
  echo "Login response: $LOGIN_RESPONSE"
fi

if [ -z "$TOKEN" ]; then
  echo "❌ Failed to get auth token"
  exit 1
fi

echo "✅ Got token: ${TOKEN:0:20}..."

# Step 2: Create a batch
echo -e "\n2️⃣  Creating batch..."
BATCH_RESPONSE=$(curl -s -X POST "$API_URL/batches" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "name": "Test Batch '$(date +%s)'",
    "description": "Test CSV import from script"
  }')

echo "Batch response: $BATCH_RESPONSE"

BATCH_ID=$(echo "$BATCH_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$BATCH_ID" ]; then
  echo "❌ Failed to create batch"
  exit 1
fi

echo "✅ Created batch: $BATCH_ID"

# Step 3: Upload CSV file
echo -e "\n3️⃣  Uploading CSV file..."
UPLOAD_RESPONSE=$(curl -s -X POST "$API_URL/batches/$BATCH_ID/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@./test-data.csv")

echo "Upload response: $UPLOAD_RESPONSE"

# Step 4: Get batch details
echo -e "\n4️⃣  Getting batch details..."
BATCH_DETAIL=$(curl -s -X GET "$API_URL/batches/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "Batch detail: $BATCH_DETAIL"

# Step 5: Get batch items
echo -e "\n5️⃣  Getting batch items..."
BATCH_ITEMS=$(curl -s -X GET "$API_URL/batches/$BATCH_ID/items" \
  -H "Authorization: Bearer $TOKEN")

echo "Batch items: $BATCH_ITEMS"

# Step 6: Process batch
echo -e "\n6️⃣  Processing batch..."
PROCESS_RESPONSE=$(curl -s -X POST "$API_URL/payments/process-batch/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "Process response: $PROCESS_RESPONSE"

# Step 7: Get batch payments
echo -e "\n7️⃣  Getting batch payments..."
BATCH_PAYMENTS=$(curl -s -X GET "$API_URL/payments/batch/$BATCH_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "Batch payments: $BATCH_PAYMENTS"

echo -e "\n✅ Test completed!"
echo "Batch ID: $BATCH_ID"
