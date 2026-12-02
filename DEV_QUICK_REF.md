# 🎯 DEVELOPMENT ENVIRONMENT - QUICK REFERENCE

## Current Status ✅

```
✅ Backend API       http://localhost:3000       (RUNNING)
✅ Frontend App      http://localhost:5173       (RUNNING)
✅ PostgreSQL DB     localhost:5432              (RUNNING)
✅ Database Schema   9 migrations applied        (COMPLETE)
```

## Access Your Application

| Resource        | URL                                        | Action                |
| --------------- | ------------------------------------------ | --------------------- |
| **Frontend**    | http://localhost:5173                      | Open in browser       |
| **API Health**  | http://localhost:3000/health               | curl to test          |
| **Database UI** | Run: `cd backend && npm run prisma:studio` | Interactive DB viewer |
| **Docs**        | See files in root                          | Full documentation    |

## Stop/Start Services

### Stop All Services

```bash
# Kill all Node processes
killall -9 node

# Stop Docker database
cd /Users/7artsstudio/AMR && docker-compose -f docker-compose.dev.yml down
```

### Start All Services (from scratch)

```bash
# Terminal 1: Database
cd /Users/7artsstudio/AMR
docker-compose -f docker-compose.dev.yml up -d
sleep 5

# Terminal 2: Backend
cd /Users/7artsstudio/AMR/backend
npm run dev

# Terminal 3: Frontend
cd /Users/7artsstudio/AMR/frontend
npm run dev
```

## Common Development Tasks

### Test the API

```bash
# Check if backend is responding
curl http://localhost:3000/health

# Get all payments
curl http://localhost:3000/api/payments

# Get all batches
curl http://localhost:3000/api/batches

# Get reconciliation status
curl http://localhost:3000/api/reconciliation
```

### View Logs

```bash
# Backend logs
cat /tmp/backend.log

# Frontend logs
cat /tmp/frontend.log

# Watch real-time
tail -f /tmp/backend.log
tail -f /tmp/frontend.log
```

### Make Database Changes

```bash
# 1. Edit /backend/prisma/schema.prisma
# 2. Create migration (interactive)
cd /Users/7artsstudio/AMR/backend
npm run prisma:migrate:dev

# 3. Name your migration (e.g., "add_new_field")
# 4. Migration applies automatically
# 5. Backend auto-reloads
```

### Reset Everything

```bash
# Stop everything first!
killall -9 node
docker-compose -f docker-compose.dev.yml down -v

# Start fresh database
docker-compose -f docker-compose.dev.yml up -d
sleep 10

# Apply migrations
cd /Users/7artsstudio/AMR/backend
npm run prisma:migrate

# Start backend
npm run dev
```

## File Structure Reference

```
/Users/7artsstudio/AMR/
│
├── backend/
│   ├── src/
│   │   ├── index.ts              ← Entry point
│   │   ├── app.ts                ← Express app setup
│   │   ├── controllers/           ← API handlers
│   │   ├── services/              ← Business logic
│   │   ├── config/                ← Configuration
│   │   └── utils/                 ← Helper functions
│   │
│   ├── prisma/
│   │   ├── schema.prisma         ← Database schema
│   │   └── migrations/            ← Migration history
│   │
│   ├── .env                       ← Environment variables
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/           ← React components
│   │   ├── pages/                ← Route pages
│   │   ├── services/             ← API clients
│   │   ├── styles/               ← CSS files
│   │   ├── App.tsx               ← Main component
│   │   └── main.tsx              ← Entry point
│   │
│   ├── vite.config.ts            ← Vite configuration
│   └── package.json
│
├── docker-compose.dev.yml        ← Database container setup
├── .env.example                  ← Example env vars
└── package.json                  ← Workspace config
```

## Useful npm Commands

### Backend

```bash
npm run dev                 # Start dev server (port 3000)
npm run build              # Compile TypeScript
npm run test               # Run tests
npm run lint               # Check code style
npm run prisma:studio      # Open database UI
npm run prisma:migrate     # Apply migrations
npm run prisma:reset       # Reset database (⚠️ DATA LOSS)
```

### Frontend

```bash
npm run dev                 # Start Vite dev server (port 5173)
npm run build              # Build for production
npm run preview            # Preview production build
npm run test               # Run tests
npm run lint               # Check code style
```

## Environment Variables

### Backend (.env)

```env
DATABASE_URL=postgresql://amr_user:amr_password@localhost:5432/amr_db
NODE_ENV=development
PORT=3000
JWT_SECRET=your-secret-key-change-in-production
AIRTEL_API_KEY=
AIRTEL_CLIENT_ID=
AIRTEL_CLIENT_SECRET=
AIRTEL_BASE_URL=https://api.sandbox.airtel.africa
```

### Frontend (auto-configured)

```env
VITE_API_URL=http://localhost:3000/api
```

## Troubleshooting

### Issue: "Port 3000 already in use"

```bash
# Find and kill the process
lsof -i :3000
# Then kill the PID: kill -9 <PID>

# Or kill all node processes
killall -9 node
```

### Issue: "Can't reach database server"

```bash
# Check if Docker is running
docker ps

# Start database
cd /Users/7artsstudio/AMR
docker-compose -f docker-compose.dev.yml up -d
```

### Issue: "Table does not exist"

```bash
# Run migrations
cd /Users/7artsstudio/AMR/backend
npm run prisma:migrate
```

### Issue: "Dependencies missing"

```bash
# Clean and reinstall
rm -rf node_modules
npm install
```

## API Endpoints Reference

### Health

- `GET /health` → `{ "status": "ok" }`

### Authentication (TBD - implement as needed)

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`

### Payments

- `GET /api/payments` - List all payments
- `POST /api/payments` - Create new payment
- `GET /api/payments/:id` - Get payment details
- `PUT /api/payments/:id` - Update payment
- `DELETE /api/payments/:id` - Delete payment

### Batches

- `GET /api/batches` - List all batches
- `POST /api/batches` - Create batch
- `GET /api/batches/:id` - Get batch details
- `PUT /api/batches/:id` - Update batch
- `DELETE /api/batches/:id` - Delete batch

### Reconciliation

- `GET /api/reconciliation` - Get reconciliation status
- `POST /api/reconciliation/run` - Trigger manual reconciliation
- `GET /api/reconciliation/exceptions` - Get exceptions

## Keyboard Shortcuts in Dev Servers

### Backend (tsx)

- `Ctrl+C` - Stop server
- Auto-restarts on file change

### Frontend (Vite)

- `Ctrl+C` - Stop server
- `h` + Enter - Show help
- File changes trigger instant HMR (no page reload needed)

## Performance Tips

1. **Keep 3 terminals open** - one for each service
2. **Check logs regularly** - catch errors early
3. **Use Prisma Studio** - for safe database exploration
4. **Git before major changes** - easy rollback if needed
5. **Restart services if issues** - clean slate approach

## Getting Help

1. **Check logs**: `tail -f /tmp/backend.log`
2. **Review errors**: Backend logs show exact error messages
3. **Database inspection**: Run `npm run prisma:studio`
4. **Check ports**: `lsof -i :3000` and `lsof -i :5173`
5. **Git history**: See recent changes and commits

## Next Development Steps

1. ✅ Services running - good!
2. 🔨 Start implementing features
3. 📝 Update database schema as needed
4. 🧪 Write tests for new features
5. 📦 Build for production when ready

---

**Last Updated**: January 20, 2025  
**Environment**: Development  
**Status**: ✅ All Systems GO!

**Remember**: Keep this file open for quick reference during development!
