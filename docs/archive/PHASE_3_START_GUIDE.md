# Phase 3: Testing & Integration - START GUIDE

**Status**: 🚀 READY TO BEGIN  
**Date**: January 20, 2026  
**All Services**: ✅ RUNNING

---

## ✅ Current System Status

All services are operational and ready for Phase 3:

```
Backend API         http://localhost:3000      ✅ Health: OK
Frontend (React)    http://localhost:5173      ✅ Running
PostgreSQL DB       localhost:5432             ✅ Healthy
Redis Cache         localhost:6379             ✅ Healthy
Grafana Monitor     http://localhost:3001      ✅ Running
```

---

## 🧪 Phase 3 Testing Activities

### Activity 1: API Endpoint Testing

**Objective**: Verify all backend endpoints are functioning correctly

**How to Test**:

1. **Test Backend Health**

```bash
curl http://localhost:3000/health
# Expected: { "status": "ok" }
```

2. **Create Test Account**

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test.user@mmr.local",
    "password": "TestPass123!",
    "firstName": "Test",
    "lastName": "User"
  }'
```

3. **Login and Get Token**

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test.user@mmr.local",
    "password": "TestPass123!"
  }'
# Copy the accessToken value for next tests
```

4. **Test Authenticated Request**

```bash
TOKEN="paste-your-token-here"

curl http://localhost:3000/api/batches \
  -H "Authorization: Bearer $TOKEN"
```

**Success Criteria**:

- [ ] Registration endpoint responds
- [ ] Login returns valid JWT token
- [ ] Authenticated endpoints require bearer token
- [ ] Error responses are proper format

---

### Activity 2: Database Verification

**Objective**: Ensure database schema is correct and accessible

**How to Test**:

1. **Connect to Database**

```bash
docker-compose exec postgres psql -U mmr_user -d mmr_db
```

2. **Run Sample Queries**

```sql
-- Inside psql:

-- Check tables exist
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public';

-- Check users created
SELECT email, "firstName" FROM "User" LIMIT 5;

-- Check migrations applied
SELECT COUNT(*) FROM "_prisma_migrations";

-- Exit
\q
```

**Success Criteria**:

- [ ] Can connect to database
- [ ] 20+ tables present
- [ ] 9 migrations completed
- [ ] Can query user data

---

### Activity 3: Frontend Testing

**Objective**: Verify React application loads and works

**How to Test**:

1. **Open in Browser**
   - Navigate to: http://localhost:5173
   - Observe page loads

2. **Check Browser Console** (F12 → Console)
   - No critical errors
   - Network tab shows API calls

3. **Verify Features**
   - [ ] Page title visible
   - [ ] React app initializes
   - [ ] No console errors
   - [ ] Hot-reload works (modify source, save)

**Success Criteria**:

- [ ] React app loads without errors
- [ ] DevTools accessible
- [ ] Can make API calls from browser
- [ ] Hot-reload functional

---

### Activity 4: Integration Testing

**Objective**: Verify frontend and backend communicate properly

**How to Test**:

1. **Browser Console Test**
   - Open http://localhost:5173
   - Press F12 (Developer Tools)
   - Go to Console tab
   - Paste and run:

```javascript
// Test API call from browser
fetch("http://localhost:3000/health")
  .then((r) => r.json())
  .then((d) => console.log("API Response:", d))
  .catch((e) => console.log("Error:", e));
```

2. **Check Network Tab**
   - Open Network tab in DevTools
   - Reload page
   - Observe API calls
   - Check response times

**Success Criteria**:

- [ ] API calls succeed from browser
- [ ] CORS headers correct
- [ ] Response times acceptable
- [ ] No network errors

---

## 📊 Testing Checklist

### Priority 1: Critical Functionality

- [ ] Backend health check responds
- [ ] Database migrations applied
- [ ] Frontend page loads
- [ ] Authentication endpoint works

### Priority 2: Core Features

- [ ] User registration works
- [ ] User login returns token
- [ ] Batch creation endpoint
- [ ] Batch list endpoint
- [ ] Database queries work

### Priority 3: Integration

- [ ] Frontend calls backend
- [ ] Proper error handling
- [ ] CORS working
- [ ] Session management ready

### Priority 4: Polish

- [ ] Performance acceptable
- [ ] Logging working
- [ ] Monitoring functional
- [ ] Documentation complete

---

## 🔍 Debugging Resources

### View Logs

```bash
# Backend logs (real-time)
docker-compose logs -f backend

# Frontend logs
docker-compose logs -f frontend

# All services
docker-compose logs -f
```

### Check Service Health

```bash
# All containers
docker-compose ps

# Backend specifically
docker-compose ps backend

# Check port availability
lsof -i :3000  # Backend port
lsof -i :5173  # Frontend port
```

### Database Debugging

```bash
# Connect
docker-compose exec postgres psql -U mmr_user -d mmr_db

# List tables
\dt

# Query counts
SELECT tablename FROM pg_tables
WHERE schemaname = 'public' ORDER BY tablename;
```

---

## 📝 Test Report Template

Save test results using this template:

```
# Phase 3 Test Results - [DATE]

## Test Environment
- Date: [YYYY-MM-DD]
- Time: [HH:MM]
- Tester: [Name]

## Test Results

### API Tests
- Health Check: [PASS/FAIL]
- Register User: [PASS/FAIL]
- Login User: [PASS/FAIL]
- List Batches: [PASS/FAIL]
- Create Batch: [PASS/FAIL]

### Database Tests
- Connect to DB: [PASS/FAIL]
- Query Users: [PASS/FAIL]
- Query Batches: [PASS/FAIL]
- Migration Count: [9/9]

### Frontend Tests
- Page Loads: [PASS/FAIL]
- No Console Errors: [PASS/FAIL]
- API Calls Work: [PASS/FAIL]
- Hot-reload Works: [PASS/FAIL]

### Integration Tests
- Frontend→Backend: [PASS/FAIL]
- Auth Flow: [PASS/FAIL]
- Error Handling: [PASS/FAIL]
- CORS Headers: [PASS/FAIL]

## Issues Found
1. [Issue]
2. [Issue]

## Notes
[Any observations]
```

---

## 🎯 Next Steps

1. **Test API Endpoints**
   - Start with health check
   - Test authentication flow
   - Create test data

2. **Verify Database**
   - Connect and query
   - Check data persistence
   - Validate schema

3. **Test Frontend**
   - Load page in browser
   - Check console for errors
   - Test API integration

4. **Document Findings**
   - Record what works
   - Note any issues
   - Plan fixes

5. **Plan Phase 4**
   - Based on Phase 3 results
   - Prioritize fixes
   - Set optimization goals

---

## 📚 Quick Reference

### Common Commands

**Start services**:

```bash
cd /Users/7artsstudio/AMR
docker-compose up -d
```

**Check status**:

```bash
docker-compose ps
```

**View logs**:

```bash
docker-compose logs -f backend
```

**Database access**:

```bash
docker-compose exec postgres psql -U mmr_user -d mmr_db
```

**Stop services**:

```bash
docker-compose down
```

---

## 🚀 You're Ready!

All systems are running. Begin Phase 3 testing activities.

**Start with**: API Endpoint Testing (Activity 1)

Good luck! 🎯
