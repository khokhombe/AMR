#!/bin/bash

# Phase 4 Day 2: Simplified E2E Test Suite (macOS compatible)

BASE_URL="http://localhost:3000/api"
FRONTEND_URL="http://localhost:5173"
TIMESTAMP=$(date +%s)
TEST_EMAIL="test-${TIMESTAMP}@example.com"
TEST_PASSWORD="TestPassword123!"

# Counters
PASSED=0
FAILED=0

echo "=========================================="
echo "PHASE 4 DAY 2: END-TO-END TEST SUITE"
echo "=========================================="

# Test 1: Backend Health
echo ""
echo "TEST 1: Backend Health Check"
RESPONSE=$(curl -s http://localhost:3000/health)
if [[ "$RESPONSE" == *"ok"* ]]; then
  echo "✓ PASS: Backend is running"
  PASSED=$((PASSED + 1))
else
  echo "✗ FAIL: Backend not responding"
  FAILED=$((FAILED + 1))
fi

# Test 2: Frontend Accessibility
echo ""
echo "TEST 2: Frontend Accessibility"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:5173)
if [[ "$HTTP_CODE" == "200" ]]; then
  echo "✓ PASS: Frontend is accessible"
  PASSED=$((PASSED + 1))
else
  echo "✗ FAIL: Frontend returned HTTP $HTTP_CODE"
  FAILED=$((FAILED + 1))
fi

# Test 3: User Registration
echo ""
echo "TEST 3: User Registration"
echo "Registering user: $TEST_EMAIL"
REGISTER=$(curl -s -X POST "${BASE_URL}/auth/register" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"$TEST_EMAIL\",
    \"password\": \"$TEST_PASSWORD\",
    \"firstName\": \"Test\",
    \"lastName\": \"User\"
  }")

if [[ "$REGISTER" == *"token"* ]]; then
  echo "✓ PASS: User registration successful"
  TOKEN=$(echo "$REGISTER" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
  PASSED=$((PASSED + 1))
else
  echo "✗ FAIL: Registration failed"
  echo "Response: $REGISTER"
  FAILED=$((FAILED + 1))
fi

# Test 4: User Login
echo ""
echo "TEST 4: User Login"
LOGIN=$(curl -s -X POST "${BASE_URL}/auth/login" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"$TEST_EMAIL\",
    \"password\": \"$TEST_PASSWORD\"
  }")

if [[ "$LOGIN" == *"token"* ]]; then
  echo "✓ PASS: User login successful"
  LOGIN_TOKEN=$(echo "$LOGIN" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
  PASSED=$((PASSED + 1))
else
  echo "✗ FAIL: Login failed"
  FAILED=$((FAILED + 1))
fi

# Test 5: Protected Route Access
if [ ! -z "$TOKEN" ]; then
  echo ""
  echo "TEST 5: Protected Route Access"
  BATCHES=$(curl -s -X GET "${BASE_URL}/batches" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json")
  
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X GET "${BASE_URL}/batches" \
    -H "Authorization: Bearer $TOKEN")
  
  if [[ "$HTTP_CODE" == "200" ]]; then
    echo "✓ PASS: Protected route accessible with token"
    PASSED=$((PASSED + 1))
  else
    echo "✗ FAIL: Protected route returned HTTP $HTTP_CODE"
    FAILED=$((FAILED + 1))
  fi
fi

# Test 6: Invalid Token Rejection
echo ""
echo "TEST 6: Invalid Token Rejection"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X GET "${BASE_URL}/batches" \
  -H "Authorization: Bearer invalid-token-xyz")

if [[ "$HTTP_CODE" == "401" ]]; then
  echo "✓ PASS: Invalid token correctly rejected (HTTP $HTTP_CODE)"
  PASSED=$((PASSED + 1))
else
  echo "✗ FAIL: Invalid token handling issue (HTTP $HTTP_CODE)"
  FAILED=$((FAILED + 1))
fi

# Test 7: Batch Creation
if [ ! -z "$TOKEN" ]; then
  echo ""
  echo "TEST 7: Batch Creation"
  BATCH=$(curl -s -X POST "${BASE_URL}/batches" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"name\": \"Test Batch ${TIMESTAMP}\",
      \"description\": \"Automated test batch\",
      \"provider\": \"AIRTEL\"
    }")
  
  if [[ "$BATCH" == *"id"* ]]; then
    echo "✓ PASS: Batch created successfully"
    BATCH_ID=$(echo "$BATCH" | grep -o '"id":"[^"]*' | head -n 1 | cut -d'"' -f4)
    PASSED=$((PASSED + 1))
  else
    echo "✗ FAIL: Batch creation failed"
    FAILED=$((FAILED + 1))
  fi
fi

# Test 8: Batch Retrieval
if [ ! -z "$TOKEN" ]; then
  echo ""
  echo "TEST 8: Batch Retrieval"
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X GET "${BASE_URL}/batches" \
    -H "Authorization: Bearer $TOKEN")
  
  if [[ "$HTTP_CODE" == "200" ]]; then
    echo "✓ PASS: Batch list retrieved successfully"
    PASSED=$((PASSED + 1))
  else
    echo "✗ FAIL: Batch retrieval failed (HTTP $HTTP_CODE)"
    FAILED=$((FAILED + 1))
  fi
fi

# Test 9: User Profile
if [ ! -z "$TOKEN" ]; then
  echo ""
  echo "TEST 9: User Profile (/me endpoint)"
  PROFILE=$(curl -s -X GET "${BASE_URL}/auth/me" \
    -H "Authorization: Bearer $TOKEN")
  
  if [[ "$PROFILE" == *"$TEST_EMAIL"* ]]; then
    echo "✓ PASS: User profile retrieved with correct email"
    PASSED=$((PASSED + 1))
  else
    echo "✗ FAIL: User profile retrieval failed"
    FAILED=$((FAILED + 1))
  fi
fi

# Test 10: Database Status
echo ""
echo "TEST 10: Database Connectivity"
HEALTH=$(curl -s http://localhost:3000/health)
if [[ "$HEALTH" == *"ok"* ]]; then
  echo "✓ PASS: Database is responsive"
  PASSED=$((PASSED + 1))
else
  echo "✗ FAIL: Database connectivity issue"
  FAILED=$((FAILED + 1))
fi

# Summary
echo ""
echo "=========================================="
echo "TEST SUMMARY"
echo "=========================================="
TOTAL=$((PASSED + FAILED))
SUCCESS_RATE=$((PASSED * 100 / TOTAL))

echo "✓ Passed: $PASSED"
echo "✗ Failed: $FAILED"
echo "Total: $TOTAL"
echo "Success Rate: ${SUCCESS_RATE}%"

if [ $FAILED -eq 0 ]; then
  echo ""
  echo "✓ ALL TESTS PASSED!"
  exit 0
else
  echo ""
  echo "✗ SOME TESTS FAILED"
  exit 1
fi
