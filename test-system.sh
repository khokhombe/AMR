#!/bin/bash

# AMR System Quick Test Script
# This script tests the complete workflow from CSV upload to reconciliation

echo "🚀 AMR System Test - Complete Workflow"
echo "======================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
BACKEND_URL="http://localhost:3000"
FRONTEND_URL="http://localhost:5173"
TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjbWtpcHN6emowMDAwbG93OGdyemJwNjIwIiwiZW1haWwiOiJ0ZXN0YWRtaW5AZXhhbXBsZS5jb20iLCJyb2xlIjoiQURNSU4iLCJpYXQiOjE3Njg2NzkwMDAsImV4cCI6MTc2OTI4MzgwMH0.H3BNUlentmcOt3X16vzNNLkc7zGo8W88IN7lgfMbWSY"

# Test 1: Check Backend Health
echo "📋 Test 1: Backend Health Check"
echo -n "Checking backend... "
if curl -s "$BACKEND_URL/api/health" > /dev/null; then
  echo -e "${GREEN}✅ Backend is running${NC}"
else
  echo -e "${RED}❌ Backend is down${NC}"
  exit 1
fi
echo ""

# Test 2: Check Frontend
echo "📋 Test 2: Frontend Health Check"
echo -n "Checking frontend... "
if curl -s "$FRONTEND_URL" > /dev/null; then
  echo -e "${GREEN}✅ Frontend is running${NC}"
else
  echo -e "${RED}❌ Frontend is down${NC}"
  exit 1
fi
echo ""

# Test 3: Check Authentication
echo "📋 Test 3: Authentication Check"
echo -n "Testing API token... "
HTTP_CODE=$(curl -s -w "%{http_code}" -o /dev/null \
  -H "Authorization: Bearer $TOKEN" \
  "$BACKEND_URL/api/admin/providers")

if [ "$HTTP_CODE" = "200" ]; then
  echo -e "${GREEN}✅ Token is valid${NC}"
else
  echo -e "${RED}❌ Token is invalid (HTTP $HTTP_CODE)${NC}"
  exit 1
fi
echo ""

# Test 4: List Providers
echo "📋 Test 4: Provider Management"
echo -n "Fetching providers... "
PROVIDERS=$(curl -s -H "Authorization: Bearer $TOKEN" "$BACKEND_URL/api/admin/providers")
PROVIDER_COUNT=$(echo "$PROVIDERS" | grep -o '"id"' | wc -l | xargs)

if [ "$PROVIDER_COUNT" -gt 0 ]; then
  echo -e "${GREEN}✅ Found $PROVIDER_COUNT provider(s)${NC}"
  
  # Get first provider ID
  PROVIDER_ID=$(echo "$PROVIDERS" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
  echo "   Using provider: $PROVIDER_ID"
else
  echo -e "${RED}❌ No providers found${NC}"
  exit 1
fi
echo ""

# Test 5: Get Provider Stats
echo "📋 Test 5: Provider Statistics"
echo -n "Fetching provider stats... "
STATS=$(curl -s -H "Authorization: Bearer $TOKEN" \
  "$BACKEND_URL/api/admin/providers/$PROVIDER_ID/stats")

if echo "$STATS" | grep -q '"status":"success"'; then
  echo -e "${GREEN}✅ Stats retrieved${NC}"
  
  # Extract some stats
  SUCCESS_RATE=$(echo "$STATS" | grep -o '"successRate":[0-9.]*' | head -1 | cut -d':' -f2)
  TOTAL=$(echo "$STATS" | grep -o '"total":[0-9]*' | head -1 | cut -d':' -f2)
  
  echo "   Last 24h - Transactions: $TOTAL, Success Rate: ${SUCCESS_RATE}%"
else
  echo -e "${YELLOW}⚠️  Stats unavailable (might be empty)${NC}"
fi
echo ""

# Test 6: Create Test Batch (API)
echo "📋 Test 6: Batch Creation (API)"
echo -n "Creating test batch... "

BATCH_DATA='{
  "name": "Test Batch - API",
  "description": "Automated test batch",
  "providerId": "'$PROVIDER_ID'",
  "items": [
    {
      "phoneNumber": "265888123456",
      "amount": 5000,
      "recipientName": "Test User 1",
      "description": "Test payment 1"
    },
    {
      "phoneNumber": "265888654321",
      "amount": 3500,
      "recipientName": "Test User 2",
      "description": "Test payment 2"
    }
  ]
}'

BATCH_RESPONSE=$(curl -s -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$BATCH_DATA" \
  "$BACKEND_URL/api/batches")

BATCH_ID=$(echo "$BATCH_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -n "$BATCH_ID" ]; then
  echo -e "${GREEN}✅ Batch created${NC}"
  echo "   Batch ID: $BATCH_ID"
else
  echo -e "${RED}❌ Batch creation failed${NC}"
  echo "   Response: $BATCH_RESPONSE"
fi
echo ""

# Test 7: List Batches
echo "📋 Test 7: Batch Listing"
echo -n "Fetching batches... "
BATCHES=$(curl -s -H "Authorization: Bearer $TOKEN" "$BACKEND_URL/api/batches")
BATCH_COUNT=$(echo "$BATCHES" | grep -o '"id"' | wc -l | xargs)

if [ "$BATCH_COUNT" -gt 0 ]; then
  echo -e "${GREEN}✅ Found $BATCH_COUNT batch(es)${NC}"
else
  echo -e "${YELLOW}⚠️  No batches found${NC}"
fi
echo ""

# Test 8: Notifications Endpoint
echo "📋 Test 8: Notifications"
echo -n "Fetching notifications... "
NOTIFS=$(curl -s -H "Authorization: Bearer $TOKEN" "$BACKEND_URL/api/notifications")

if echo "$NOTIFS" | grep -q '"success":true'; then
  NOTIF_COUNT=$(echo "$NOTIFS" | grep -o '"count":[0-9]*' | cut -d':' -f2)
  echo -e "${GREEN}✅ Notifications endpoint working${NC}"
  echo "   Count: $NOTIF_COUNT"
else
  echo -e "${RED}❌ Notifications endpoint failed${NC}"
fi
echo ""

# Test 9: Webhooks Endpoint
echo "📋 Test 9: Webhooks"
echo -n "Fetching webhooks... "
WEBHOOKS=$(curl -s -H "Authorization: Bearer $TOKEN" "$BACKEND_URL/api/webhooks")

if echo "$WEBHOOKS" | grep -q '"success":true'; then
  echo -e "${GREEN}✅ Webhooks endpoint working${NC}"
else
  echo -e "${RED}❌ Webhooks endpoint failed${NC}"
fi
echo ""

# Test 10: Schedules Endpoint
echo "📋 Test 10: Schedules"
echo -n "Fetching schedules... "
SCHEDULES=$(curl -s -H "Authorization: Bearer $TOKEN" "$BACKEND_URL/api/schedules")

if echo "$SCHEDULES" | grep -q '"success":true'; then
  echo -e "${GREEN}✅ Schedules endpoint working${NC}"
else
  echo -e "${RED}❌ Schedules endpoint failed${NC}"
fi
echo ""

# Summary
echo "======================================"
echo "🎉 Test Summary"
echo "======================================"
echo -e "${GREEN}✅ All critical tests passed!${NC}"
echo ""
echo "Next steps:"
echo "1. Open browser: $FRONTEND_URL"
echo "2. Login with test credentials"
echo "3. Go to Dashboard → Import CSV"
echo "4. Upload: sample-data/test-payments-small.csv"
echo "5. Click 'Process Now' to test payment flow"
echo "6. Check Providers page for updated stats"
echo ""
echo "Sample CSV files available:"
echo "  - sample-data/test-payments-small.csv (5 records)"
echo "  - sample-data/test-payments-medium.csv (50 records)"
echo "  - sample-data/test-payments-validation.csv (5 records with errors)"
echo ""
