# Phase 3: Testing & Integration Framework

**Phase Status**: 🚀 STARTING  
**Date**: January 20, 2026  
**Objective**: Comprehensive testing of APIs, database, and frontend integration

---

## 📋 Phase 3 Testing Plan

### 1️⃣ API Endpoint Testing (Priority: HIGH)

#### Authentication Endpoints

```bash
# Register new user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@mmr.local",
    "password": "TestPass123!",
    "firstName": "Test",
    "lastName": "User"
  }'

# Login and get token
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@mmr.local",
    "password": "TestPass123!"
  }' | jq .

# Store token for use in other requests
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"testuser@mmr.local","password":"TestPass123!"}' | jq -r .accessToken)

echo "Token: $TOKEN"
```

#### Payment Batch Endpoints

```bash
# List all batches
curl http://localhost:3000/api/batches \
  -H "Authorization: Bearer $TOKEN"

# Create new batch
curl -X POST http://localhost:3000/api/batches \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Batch 001",
    "provider": "AIRTEL",
    "totalAmount": 5000,
    "currency": "MWK",
    "payments": [
      {
        "recipientId": "recipient-001",
        "amount": 2500,
        "currency": "MWK"
      },
      {
        "recipientId": "recipient-002",
        "amount": 2500,
        "currency": "MWK"
      }
    ]
  }' | jq .

# Get specific batch
BATCH_ID="batch-uuid-here"
curl http://localhost:3000/api/batches/$BATCH_ID \
  -H "Authorization: Bearer $TOKEN"
```

#### Provider Endpoints

```bash
# List all providers
curl http://localhost:3000/api/providers \
  -H "Authorization: Bearer $TOKEN"

# Get provider health status
curl http://localhost:3000/api/providers/health \
  -H "Authorization: Bearer $TOKEN"
```

---

### 2️⃣ Database Testing (Priority: HIGH)

#### Connect to PostgreSQL

```bash
docker-compose exec postgres psql -U mmr_user -d mmr_db
```

#### Test Queries

```sql
-- List all users
SELECT id, email, "firstName", "lastName" FROM "User" LIMIT 5;

-- List all providers
SELECT id, name, status FROM "Provider" LIMIT 5;

-- List all batches
SELECT id, name, provider, status, "totalAmount" FROM "PaymentBatch" LIMIT 10;

-- Count records
SELECT
  (SELECT COUNT(*) FROM "User") as users,
  (SELECT COUNT(*) FROM "PaymentBatch") as batches,
  (SELECT COUNT(*) FROM "Payment") as payments;

-- Check migration history
SELECT id, checksum, finished_at FROM "_prisma_migrations" ORDER BY finished_at DESC;

-- Verify tables exist
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;
```

---

### 3️⃣ Frontend Testing (Priority: HIGH)

#### Access React Application

```
Browser: http://localhost:5173
```

#### Test Checklist

- [ ] Page loads without errors
- [ ] React DevTools available (F12)
- [ ] Console shows no critical errors
- [ ] Hot-reload working (modify src files, see updates)
- [ ] Login form renders
- [ ] Navigation works
- [ ] Responsive design responsive

#### Browser Console Tests

```javascript
// Check if React is loaded
console.log(typeof window.__REACT_DEVTOOLS_GLOBAL_HOOK__);

// Check network requests
// Open Network tab in DevTools, observe API calls
```

---

### 4️⃣ Integration Testing (Priority: MEDIUM)

#### Frontend → Backend Communication

```bash
# 1. Open browser console (F12)
# 2. Test API call from console:

fetch('http://localhost:3000/api/batches', {
  method: 'GET',
  headers: {
    'Authorization': 'Bearer YOUR_TOKEN_HERE'
  }
})
.then(r => r.json())
.then(d => console.log(d))
```

#### Authentication Flow

1. Open http://localhost:5173
2. Fill login form with test credentials
3. Submit form
4. Verify API call in Network tab
5. Check token stored in localStorage/sessionStorage
6. Verify redirect to dashboard

---

## 🧪 Test Scenario 1: User Registration & Login

### Step 1: Register User

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@test.local",
    "password": "SecurePass123!",
    "firstName": "Alice",
    "lastName": "Tester"
  }'
```

**Expected Response**:

```json
{
  "id": "user-uuid",
  "email": "alice@test.local",
  "firstName": "Alice",
  "lastName": "Tester",
  "createdAt": "2026-01-20T..."
}
```

### Step 2: Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@test.local",
    "password": "SecurePass123!"
  }'
```

**Expected Response**:

```json
{
  "accessToken": "eyJ...",
  "refreshToken": "eyJ...",
  "user": { ... }
}
```

### Step 3: Verify Token Works

```bash
TOKEN="eyJ..."
curl http://localhost:3000/api/batches \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response**: List of batches (empty array is OK)

---

## 🧪 Test Scenario 2: Payment Batch Creation

### Prerequisites

- ✅ User registered and logged in
- ✅ Have valid JWT token

### Step 1: Create Batch

```bash
curl -X POST http://localhost:3000/api/batches \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Salary Batch - January",
    "description": "Employee salaries",
    "provider": "AIRTEL",
    "currency": "MWK",
    "payments": [
      {
        "recipientId": "emp-001",
        "amount": 10000,
        "currency": "MWK"
      },
      {
        "recipientId": "emp-002",
        "amount": 15000,
        "currency": "MWK"
      }
    ]
  }'
```

**Expected Response**:

```json
{
  "id": "batch-uuid",
  "name": "Salary Batch - January",
  "status": "DRAFT",
  "totalAmount": 25000,
  "totalCount": 2,
  "createdAt": "2026-01-20T..."
}
```

### Step 2: Retrieve Batch

```bash
BATCH_ID="batch-uuid"
curl http://localhost:3000/api/batches/$BATCH_ID \
  -H "Authorization: Bearer $TOKEN"
```

### Step 3: Verify in Database

```sql
SELECT * FROM "PaymentBatch" WHERE id = 'batch-uuid';
SELECT * FROM "Payment" WHERE "batchId" = 'batch-uuid';
```

---

## 🧪 Test Scenario 3: Provider Management

### Step 1: List Available Providers

```bash
curl http://localhost:3000/api/providers \
  -H "Authorization: Bearer $TOKEN"
```

**Expected**: List of providers (Airtel, M-Pesa, MTN, etc.)

### Step 2: Check Provider Health

```bash
curl http://localhost:3000/api/providers/AIRTEL/health \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response**:

```json
{
  "provider": "AIRTEL",
  "status": "healthy",
  "lastCheck": "2026-01-20T..."
}
```

---

## 📊 Monitoring & Debugging

### Backend Logs

```bash
# Real-time logs
docker-compose logs -f backend

# Last 50 lines
docker-compose logs backend --tail=50

# Filter errors
docker-compose logs backend | grep ERROR

# Specific timeframe
docker-compose logs --since 10m backend
```

### Frontend Dev Tools

```
F12 → Console: JavaScript console for debugging
F12 → Network: See all API requests/responses
F12 → Storage: View localStorage/sessionStorage
F12 → React DevTools: Inspect React component tree
```

### Database Monitoring

```bash
# Check active connections
docker-compose exec postgres psql -U mmr_user -d mmr_db \
  -c "SELECT datname, count(*) FROM pg_stat_activity GROUP BY datname;"

# View slow queries (PostgreSQL)
docker-compose exec postgres psql -U mmr_user -d mmr_db \
  -c "SELECT query, mean_time, calls FROM pg_stat_statements LIMIT 10;"
```

---

## ✅ Test Results Template

Use this to track test results:

```markdown
## Test Run: 2026-01-20 14:00

### Authentication

- [ ] Register User: PASS/FAIL
- [ ] Login: PASS/FAIL
- [ ] Token Valid: PASS/FAIL
- [ ] Logout: PASS/FAIL

### Batches

- [ ] Create Batch: PASS/FAIL
- [ ] List Batches: PASS/FAIL
- [ ] Get Batch: PASS/FAIL
- [ ] Update Batch: PASS/FAIL

### Payments

- [ ] Create Payment: PASS/FAIL
- [ ] List Payments: PASS/FAIL
- [ ] Payment Status: PASS/FAIL

### Database

- [ ] Users Table: PASS/FAIL
- [ ] Batches Table: PASS/FAIL
- [ ] Payments Table: PASS/FAIL
- [ ] Data Persistence: PASS/FAIL

### Frontend

- [ ] Page Loads: PASS/FAIL
- [ ] API Calls Work: PASS/FAIL
- [ ] Login Form: PASS/FAIL
- [ ] Error Handling: PASS/FAIL

### Issues Found

1. [Issue description]
2. [Issue description]

### Notes

[Any relevant notes]
```

---

## 🚀 Phase 3 Milestone Timeline

### Week 1: Core API Testing

- [ ] All authentication endpoints verified
- [ ] Batch CRUD operations tested
- [ ] Database queries validated
- [ ] Error responses documented

### Week 2: Frontend Integration

- [ ] Frontend loads without errors
- [ ] API calls working from browser
- [ ] Login/auth flow complete
- [ ] UI/UX basic testing done

### Week 3: Data Validation

- [ ] Input validation working
- [ ] Business logic verified
- [ ] Edge cases handled
- [ ] Database constraints enforced

### Week 4: Performance & Polish

- [ ] Response times acceptable
- [ ] No memory leaks
- [ ] Error recovery working
- [ ] Ready for Phase 4

---

## 📚 Reference Resources

### API Documentation

- Backend source: `/backend/src/routes/`
- API routes: `/backend/src/routes/*.routes.ts`
- Controllers: `/backend/src/controllers/`

### Database Schema

- Prisma schema: `/backend/prisma/schema.prisma`
- Migrations: `/backend/prisma/migrations/`

### Frontend Code

- Entry: `/frontend/src/main.tsx`
- Components: `/frontend/src/components/`
- Services: `/frontend/src/services/`

---

**Phase 3 Started**: January 20, 2026  
**Status**: 🚀 READY FOR TESTING

Begin with Test Scenario 1 and track results using the template above.
