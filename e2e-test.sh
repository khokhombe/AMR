#!/bin/bash

# Phase 4 Day 2: Comprehensive E2E Test Suite
# This script tests all critical user flows

set -e

BASE_URL="http://localhost:3000/api"
FRONTEND_URL="http://localhost:5173"
TIMESTAMP=$(date +%s)
TEST_EMAIL="test-${TIMESTAMP}@example.com"
TEST_PASSWORD="TestPassword123!"

# Color codes for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test results tracking
TESTS_PASSED=0
TESTS_FAILED=0
TEST_RESULTS=""

# ============================================================================
# TEST UTILITIES
# ============================================================================

log_test() {
  echo -e "${YELLOW}→ $1${NC}"
}

log_pass() {
  echo -e "${GREEN}✓ $1${NC}"
  TESTS_PASSED=$((TESTS_PASSED + 1))
}

log_fail() {
  echo -e "${RED}✗ $1${NC}"
  TESTS_FAILED=$((TESTS_FAILED + 1))
  TEST_RESULTS="${TEST_RESULTS}\n❌ $1"
}

assert_status() {
  local response=$1
  local expected=$2
  local test_name=$3
  
  local status=$(echo "$response" | head -n 1)
  
  if [[ "$status" == *"$expected"* ]]; then
    log_pass "$test_name (Status: $expected)"
  else
    log_fail "$test_name (Expected $expected, got: $status)"
  fi
}

# ============================================================================
# TEST 1: Backend Health Check
# ============================================================================

echo -e "\n${YELLOW}=== TEST 1: Backend Health Check ===${NC}"
log_test "Checking backend health endpoint"

HEALTH_RESPONSE=$(curl -s -w "\n%{http_code}" http://localhost:3000/health)
STATUS=$(echo "$HEALTH_RESPONSE" | tail -1)

if [[ "$STATUS" == "200" ]]; then
  log_pass "Backend is running and responding"
else
  log_fail "Backend health check failed (Status: $STATUS)"
  exit 1
fi

# ============================================================================
# TEST 2: Frontend Accessibility
# ============================================================================

echo -e "\n${YELLOW}=== TEST 2: Frontend Accessibility ===${NC}"
log_test "Checking frontend is accessible"

FRONTEND_RESPONSE=$(curl -s -w "\n%{http_code}" http://localhost:5173)
STATUS=$(echo "$FRONTEND_RESPONSE" | tail -1)

if [[ "$STATUS" == "200" ]]; then
  log_pass "Frontend is running and accessible"
else
  log_fail "Frontend health check failed (Status: $STATUS)"
fi

# ============================================================================
# TEST 3: Database Connectivity
# ============================================================================

echo -e "\n${YELLOW}=== TEST 3: Database Connectivity ===${NC}"
log_test "Checking database connection"

DB_CHECK=$(curl -s -X GET "${BASE_URL}/auth/status" \
  -H "Content-Type: application/json")

if [[ ! -z "$DB_CHECK" ]]; then
  log_pass "Database is accessible"
else
  log_fail "Database connectivity test failed"
fi

# ============================================================================
# TEST 4: User Registration
# ============================================================================

echo -e "\n${YELLOW}=== TEST 4: User Registration ===${NC}"
log_test "Testing user registration with email: $TEST_EMAIL"

REGISTER_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "${BASE_URL}/auth/register" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"$TEST_EMAIL\",
    \"password\": \"$TEST_PASSWORD\",
    \"firstName\": \"Test\",
    \"lastName\": \"User\"
  }")

HTTP_STATUS=$(echo "$REGISTER_RESPONSE" | tail -1)
BODY=$(echo "$REGISTER_RESPONSE" | head -n -1)

if [[ "$HTTP_STATUS" == "201" ]] || [[ "$HTTP_STATUS" == "200" ]]; then
  log_pass "User registration successful (Status: $HTTP_STATUS)"
  
  # Extract token from response
  TOKEN=$(echo "$BODY" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
  
  if [[ ! -z "$TOKEN" ]]; then
    log_pass "JWT token received and extracted"
  else
    log_fail "Token not found in registration response"
  fi
else
  log_fail "User registration failed (Status: $HTTP_STATUS)"
  echo "Response: $BODY"
fi

# ============================================================================
# TEST 5: User Login
# ============================================================================

echo -e "\n${YELLOW}=== TEST 5: User Login ===${NC}"
log_test "Testing user login with registered credentials"

LOGIN_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "${BASE_URL}/auth/login" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"$TEST_EMAIL\",
    \"password\": \"$TEST_PASSWORD\"
  }")

HTTP_STATUS=$(echo "$LOGIN_RESPONSE" | tail -1)
BODY=$(echo "$LOGIN_RESPONSE" | head -n -1)

if [[ "$HTTP_STATUS" == "200" ]]; then
  log_pass "User login successful (Status: $HTTP_STATUS)"
  
  # Extract token from response
  TOKEN=$(echo "$BODY" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
  
  if [[ ! -z "$TOKEN" ]]; then
    log_pass "JWT token received for authenticated session"
  else
    log_fail "Token not found in login response"
  fi
else
  log_fail "User login failed (Status: $HTTP_STATUS)"
  echo "Response: $BODY"
fi

# ============================================================================
# TEST 6: Protected Route Access (with token)
# ============================================================================

if [[ ! -z "$TOKEN" ]]; then
  echo -e "\n${YELLOW}=== TEST 6: Protected Route Access ===${NC}"
  log_test "Testing protected route access with valid token"
  
  PROTECTED_RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${BASE_URL}/batches" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json")
  
  HTTP_STATUS=$(echo "$PROTECTED_RESPONSE" | tail -1)
  
  if [[ "$HTTP_STATUS" == "200" ]]; then
    log_pass "Protected route accessible with valid token (Status: $HTTP_STATUS)"
  else
    log_fail "Protected route access failed (Status: $HTTP_STATUS)"
  fi
fi

# ============================================================================
# TEST 7: Batch Creation
# ============================================================================

if [[ ! -z "$TOKEN" ]]; then
  echo -e "\n${YELLOW}=== TEST 7: Batch Creation ===${NC}"
  log_test "Creating a new payment batch"
  
  BATCH_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "${BASE_URL}/batches" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"name\": \"Test Batch ${TIMESTAMP}\",
      \"description\": \"Automated test batch\",
      \"provider\": \"AIRTEL\"
    }")
  
  HTTP_STATUS=$(echo "$BATCH_RESPONSE" | tail -1)
  BODY=$(echo "$BATCH_RESPONSE" | head -n -1)
  
  if [[ "$HTTP_STATUS" == "201" ]] || [[ "$HTTP_STATUS" == "200" ]]; then
    log_pass "Batch created successfully (Status: $HTTP_STATUS)"
    
    # Extract batch ID
    BATCH_ID=$(echo "$BODY" | grep -o '"id":"[^"]*' | head -1 | cut -d'"' -f4)
    
    if [[ ! -z "$BATCH_ID" ]]; then
      log_pass "Batch ID extracted: ${BATCH_ID:0:8}..."
    else
      log_fail "Batch ID not found in response"
    fi
  else
    log_fail "Batch creation failed (Status: $HTTP_STATUS)"
    echo "Response: $BODY"
  fi
fi

# ============================================================================
# TEST 8: Batch Retrieval
# ============================================================================

if [[ ! -z "$TOKEN" ]]; then
  echo -e "\n${YELLOW}=== TEST 8: Batch Retrieval ===${NC}"
  log_test "Retrieving list of batches"
  
  LIST_RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${BASE_URL}/batches" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json")
  
  HTTP_STATUS=$(echo "$LIST_RESPONSE" | tail -1)
  
  if [[ "$HTTP_STATUS" == "200" ]]; then
    log_pass "Batch list retrieved successfully (Status: $HTTP_STATUS)"
  else
    log_fail "Batch retrieval failed (Status: $HTTP_STATUS)"
  fi
fi

# ============================================================================
# TEST 9: User Profile
# ============================================================================

if [[ ! -z "$TOKEN" ]]; then
  echo -e "\n${YELLOW}=== TEST 9: User Profile ===${NC}"
  log_test "Retrieving user profile"
  
  PROFILE_RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${BASE_URL}/auth/profile" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json")
  
  HTTP_STATUS=$(echo "$PROFILE_RESPONSE" | tail -1)
  BODY=$(echo "$PROFILE_RESPONSE" | head -n -1)
  
  if [[ "$HTTP_STATUS" == "200" ]]; then
    log_pass "User profile retrieved successfully (Status: $HTTP_STATUS)"
    
    # Check if email matches
    if [[ "$BODY" == *"$TEST_EMAIL"* ]]; then
      log_pass "User profile contains correct email"
    else
      log_fail "User email mismatch in profile"
    fi
  else
    log_fail "User profile retrieval failed (Status: $HTTP_STATUS)"
  fi
fi

# ============================================================================
# TEST 10: Invalid Token Rejection
# ============================================================================

echo -e "\n${YELLOW}=== TEST 10: Invalid Token Rejection ===${NC}"
log_test "Testing protected route with invalid token"

INVALID_TOKEN_RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "${BASE_URL}/batches" \
  -H "Authorization: Bearer invalid-token-xyz" \
  -H "Content-Type: application/json")

HTTP_STATUS=$(echo "$INVALID_TOKEN_RESPONSE" | tail -1)

if [[ "$HTTP_STATUS" == "401" ]]; then
  log_pass "Invalid token correctly rejected (Status: $HTTP_STATUS)"
else
  log_fail "Invalid token handling issue (Status: $HTTP_STATUS)"
fi

# ============================================================================
# TEST SUMMARY
# ============================================================================

echo -e "\n${YELLOW}=== TEST SUMMARY ===${NC}"
echo -e "${GREEN}✓ Tests Passed: $TESTS_PASSED${NC}"
echo -e "${RED}✗ Tests Failed: $TESTS_FAILED${NC}"

TOTAL_TESTS=$((TESTS_PASSED + TESTS_FAILED))
SUCCESS_RATE=$((TESTS_PASSED * 100 / TOTAL_TESTS))

echo -e "\nSuccess Rate: ${SUCCESS_RATE}% ($TESTS_PASSED/$TOTAL_TESTS)"

if [[ $TESTS_FAILED -eq 0 ]]; then
  echo -e "${GREEN}✓ All tests passed!${NC}"
  exit 0
else
  echo -e "${RED}✗ Some tests failed${NC}"
  if [[ ! -z "$TEST_RESULTS" ]]; then
    echo -e "\nFailed Tests:${TEST_RESULTS}"
  fi
  exit 1
fi
