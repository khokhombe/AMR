# Quick Start Guide - AMR Application

## 🚀 Start Development Environment (5 minutes)

### Terminal 1: Database & Backend

```bash
# Start PostgreSQL
docker-compose up -d

# Wait 10 seconds for DB to start
sleep 10

# Navigate to backend
cd /Users/7artsstudio/AMR/backend

# Run migrations
npm run prisma:migrate

# (Optional) Seed sample data
npm run seed

# Start backend server (runs on :3000)
npm run dev
```

### Terminal 2: Frontend

```bash
# Navigate to frontend
cd /Users/7artsstudio/AMR/frontend

# Start dev server (runs on :5173)
npm run dev
```

### Terminal 3: Database Browser (Optional)

```bash
# Navigate to backend
cd /Users/7artsstudio/AMR/backend

# Open Prisma Studio (browser UI for DB)
npm run prisma:studio
```

### Open in Browser

```
http://localhost:5173
```

---

## 🔐 Default Login Credentials

**Admin User**:

- Email: `admin@amr.mw`
- Password: `admin123`

**Finance User**:

- Email: `finance@amr.com`
- Password: `Finance123!`

**Viewer User**:

- Email: `viewer@amr.com`
- Password: `Viewer123!`

---

## 📊 Accessing New Features

### Analytics Dashboard

**URL**: http://localhost:5173/analytics  
**Access**: All authenticated users  
**Shows**: System metrics, charts, recent activity

### Audit Logs

**URL**: http://localhost:5173/audit-logs  
**Access**: Admin only  
**Shows**: User activity, filtered by multiple criteria

---

## 🧪 Quick API Test

### Test Health Check

```bash
curl http://localhost:3000/health
```

### Test Authentication

```bash
# Get token
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@amr.mw","password":"admin123"}' | jq -r '.data.token')

echo "Token: $TOKEN"

# Test analytics endpoint
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/analytics/overview | jq .
```

---

## 🛠️ Common Commands

### Backend

```bash
# Development
npm run dev              # Start with hot reload

# Building
npm run build            # TypeScript compile
npm run prisma:generate  # Generate Prisma Client

# Database
npm run prisma:migrate   # Run pending migrations
npm run prisma:reset     # Reset DB (development only!)
npm run prisma:studio    # Open Prisma Studio

# Testing
npm run test             # Run all tests
npm run test:coverage    # Coverage report

# Code Quality
npm run lint             # ESLint
npm run type-check       # TypeScript check
```

### Frontend

```bash
# Development
npm run dev              # Start dev server

# Building
npm run build            # Build for production
npm run preview          # Preview production build

# Code Quality
npm run type-check       # TypeScript check
npm run lint             # ESLint

# Testing
npm run test             # Vitest
npm run test:coverage    # Coverage report
```

---

## 📁 Key Files Overview

### Backend

- **Main App**: `backend/src/app.ts` (middleware stack setup)
- **Analytics Service**: `backend/src/services/analytics-service.ts` (metrics)
- **Audit Service**: `backend/src/services/audit-service.ts` (logging)
- **Email Service**: `backend/src/services/email-service.ts` (notifications)
- **Routes**: `backend/src/routes/` (all API endpoints)

### Frontend

- **Main App**: `frontend/src/App.tsx` (routing)
- **Analytics Page**: `frontend/src/pages/AnalyticsDashboard.tsx` (charts)
- **Audit Page**: `frontend/src/pages/AuditLogs.tsx` (audit viewer)
- **API Client**: `frontend/src/services/api-client.ts` (API calls)
- **Components**: `frontend/src/components/` (reusable UI)

---

## 🔍 Troubleshooting

### Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill process
kill -9 <PID>
```

### Database Connection Failed

```bash
# Check if Docker is running
docker ps

# Restart Docker containers
docker-compose restart

# Check logs
docker-compose logs postgres
```

### Missing Environment Variables

```bash
# Copy example file
cp backend/.env.example backend/.env

# Edit with your values
nano backend/.env
```

### TypeScript Errors in VS Code

```bash
# Reload window: Cmd+Shift+P → Developer: Reload Window
# Or restart TypeScript server: Cmd+Shift+P → TypeScript: Restart TS Server
```

---

## 📝 Documentation Files

| File                           | Purpose                          |
| ------------------------------ | -------------------------------- |
| `PHASE_1_COMPLETE.md`          | Backend implementation details   |
| `TESTING_AND_CONFIGURATION.md` | Testing guide & security testing |
| `SECURITY_HARDENING.md`        | Security features & compliance   |
| `PROJECT_COMPLETE_SUMMARY.md`  | Complete overview                |

---

## 🚀 Deployment Quick Start

### Build for Production

```bash
# Backend
cd backend
npm run build

# Frontend
cd frontend
npm run build
```

### Environment Setup for Production

```bash
# Backend .env for production
cp backend/.env.example backend/.env.production
# Update with production values:
# - Database URL
# - SMTP credentials
# - JWT secret
# - API_URL (for CORS)

# Frontend .env for production
cp frontend/.env.example frontend/.env.production
# Update API_URL to production endpoint
```

### Database Backup

```bash
# Backup PostgreSQL
docker-compose exec postgres pg_dump -U amr_user -d amr_db > backup.sql

# Restore from backup
cat backup.sql | docker-compose exec -T postgres psql -U amr_user -d amr_db
```

---

## 📞 Support

### Check Application Status

```bash
# Backend health
curl http://localhost:3000/health

# Frontend build
npm run type-check

# Database connection
npm run prisma:studio
```

### View Logs

```bash
# Backend logs (if using nodemon)
# Terminal should show output in real-time

# Database logs
docker-compose logs postgres

# All services
docker-compose logs -f
```

### Reset Everything (Development Only)

```bash
# Stop all services
docker-compose down -v

# Clean dependencies
rm -rf node_modules package-lock.json
cd backend && rm -rf node_modules && cd ../frontend && rm -rf node_modules && cd ..

# Reinstall
npm install

# Restart
docker-compose up -d
npm run prisma:migrate
npm run seed
```

---

## 🎯 Next Steps

1. **Start the application** (use commands above)
2. **Test analytics** (navigate to /analytics)
3. **Test audit logs** (navigate to /audit-logs)
4. **Run security tests** (see TESTING_AND_CONFIGURATION.md)
5. **Review documentation** (read PROJECT_COMPLETE_SUMMARY.md)
6. **Deploy to staging** (when ready)

---

## 📊 System Info

**Backend**:

- Server: http://localhost:3000
- Health: http://localhost:3000/health
- API Base: http://localhost:3000/api

**Frontend**:

- URL: http://localhost:5173
- Build output: frontend/dist/

**Database**:

- Host: localhost:5432
- Database: amr_db
- User: amr_user
- Studio: npm run prisma:studio (in backend)

---

**Happy coding! 🚀**

For detailed information, see the comprehensive documentation files in the project root.
