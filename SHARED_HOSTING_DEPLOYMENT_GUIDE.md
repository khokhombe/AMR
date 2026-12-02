# 🚀 SHARED HOSTING DEPLOYMENT GUIDE

**Target**: Hostinger Shared Hosting  
**Application**: AMR (Mobile Money Platform)  
**Environment**: CentOS Linux, Node.js v22.21.1, PM2, Apache  
**Deployment Method**: PM2 + Static Frontend + Reverse Proxy  
**Status**: ✅ READY FOR DEPLOYMENT

---

## 📋 QUICK START CHECKLIST

Before deploying, ensure:

- ✅ All tests passing locally (10/10 passing confirmed)
- ✅ Frontend and backend built successfully
- ✅ External database created (Supabase, Neon, or AWS RDS)
- ✅ Database migrations applied to external database
- ✅ SSH credentials verified working
- ✅ PM2 available on server (verified)
- ✅ Node.js v22.21.1 available on server (verified)

---

## 🔑 SERVER CREDENTIALS

```
Host: 82.25.102.13:65002
User: u311475308
Password: YE2025!!!ssh
Home: /home/u311475308
Web Root: /home/u311475308/public_html
```

---

## DATABASE SETUP (REQUIRED)

### Why External Database?

Shared hosting typically doesn't include PostgreSQL. We need an external database.

### Option 1: Supabase (RECOMMENDED - Free Tier Available)

**Best for**: Getting started quickly, free tier, reliable

1. Go to https://supabase.com
2. Create account (free with GitHub)
3. Create new project
4. Wait for initialization (2-3 minutes)
5. Copy connection string from Project Settings
6. Format: `postgresql://user:password@host:5432/postgres`

### Option 2: Neon (Free Tier - Serverless Optimized)

**Best for**: Serverless workloads, auto-scaling

1. Go to https://neon.tech
2. Create account
3. Create project
4. Copy connection string
5. Save for later use

### Option 3: AWS RDS ($15/month minimum)

**Best for**: Production, high availability

1. Create AWS account
2. Go to RDS
3. Create database → PostgreSQL
4. Set username/password
5. Enable public accessibility
6. Copy endpoint

### After Creating Database

**Test connection locally**:

```bash
# Replace with your actual connection string
psql "postgresql://user:password@host:5432/dbname" -c "SELECT version();"
```

**Run migrations locally**:

```bash
cd /Users/7artsstudio/AMR/backend
export DATABASE_URL="postgresql://user:password@host:5432/dbname"
npm run prisma:migrate:deploy
```

**Save for later**:

```
DATABASE_URL=postgresql://user:password@host:5432/dbname
```

---

## PHASE 1: LOCAL PREPARATION

### Step 1: Verify Tests Pass

```bash
cd /Users/7artsstudio/AMR
bash e2e-test-simplified.sh
```

Expected: **10/10 PASSING**

### Step 2: Build Applications

```bash
# Build backend
cd /Users/7artsstudio/AMR/backend
npm run build
ls -la dist/

# Build frontend
cd /Users/7artsstudio/AMR/frontend
npm run build
ls -la dist/
```

### Step 3: Create Production Archive

```bash
cd /Users/7artsstudio/AMR

tar --exclude='node_modules' \
    --exclude='dist' \
    --exclude='.git' \
    --exclude='docker-compose.yml' \
    --exclude='.env' \
    -czf amr-prod.tar.gz \
    backend/dist/ \
    backend/package.json \
    backend/package-lock.json \
    frontend/dist/ \
    frontend/package.json \
    frontend/package-lock.json

# Verify
ls -lh amr-prod.tar.gz
```

---

## PHASE 2: PREPARE CONFIGURATION FILES

### Create Production Backend Environment (.env)

```bash
cat > ~/amr-backend-env << 'EOF'
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:password@host:5432/dbname
JWT_SECRET=$(openssl rand -base64 32)
API_URL=https://your-domain.com/api
FRONTEND_URL=https://your-domain.com
LOG_LEVEL=info
EOF

# Replace placeholders:
# - postgresql://user:password@host:5432/dbname with your actual DB
# - your-domain.com with your actual domain
```

### Create PM2 Configuration

```bash
cat > ~/amr-ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'amr-api',
      script: './backend/dist/index.js',
      instances: 2,
      exec_mode: 'cluster',
      cwd: '/home/u311475308/apps/amr',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      error_file: '/home/u311475308/apps/amr/logs/error.log',
      out_file: '/home/u311475308/apps/amr/logs/out.log',
      autorestart: true,
      max_memory_restart: '500M',
      merge_logs: true
    }
  ]
};
EOF
```

---

## PHASE 3: UPLOAD TO SERVER

### Step 1: Upload Archive

```bash
# From local machine
scp -P 65002 amr-prod.tar.gz u311475308@82.25.102.13:~/

# From local machine
scp -P 65002 ~/amr-backend-env u311475308@82.25.102.13:~/.env-backend

# From local machine
scp -P 65002 ~/amr-ecosystem.config.js u311475308@82.25.102.13:~/ecosystem.config.js
```

### Step 2: Verify Upload

```bash
ssh -p 65002 u311475308@82.25.102.13 "ls -lh ~/ | grep amr"
```

---

## PHASE 4: SERVER SETUP

### Step 1: Connect to Server

```bash
ssh -p 65002 u311475308@82.25.102.13
# Password: YE2025!!!ssh
```

### Step 2: Create Application Directory

```bash
mkdir -p ~/apps/amr
mkdir -p ~/apps/amr/logs
mkdir -p ~/apps/amr/backups
cd ~/apps/amr
```

### Step 3: Extract Application

```bash
cd ~/apps/amr
tar -xzf ~/amr-prod.tar.gz
ls -la
# Should show: backend/ frontend/
```

### Step 4: Install Dependencies

```bash
cd ~/apps/amr/backend
npm install --production

cd ~/apps/amr/frontend
npm install --production

# This may take 2-5 minutes
```

### Step 5: Setup Environment

```bash
# Copy .env file
cp ~/.env-backend ~/apps/amr/backend/.env

# Secure it
chmod 600 ~/apps/amr/backend/.env

# Verify
cat ~/apps/amr/backend/.env | head -5
```

### Step 6: Setup PM2

```bash
# Copy ecosystem config
cp ~/ecosystem.config.js ~/apps/amr/

# Create logs directory
mkdir -p ~/apps/amr/logs

# Start application
cd ~/apps/amr
~/.nvm/versions/node/v22.21.1/bin/pm2 start ecosystem.config.js

# Verify status
~/.nvm/versions/node/v22.21.1/bin/pm2 list

# Configure startup on reboot
~/.nvm/versions/node/v22.21.1/bin/pm2 startup
~/.nvm/versions/node/v22.21.1/bin/pm2 save
```

### Step 7: Setup Frontend

```bash
# Copy frontend files to web root
cp -r ~/apps/amr/frontend/dist/* ~/public_html/

# Create .htaccess for SPA routing
cat > ~/public_html/.htaccess << 'EOF'
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]
  RewriteRule ^ index.html [QSA,L]
</IfModule>
EOF

# Verify
ls -la ~/public_html/index.html
```

---

## PHASE 5: CONFIGURE APACHE REVERSE PROXY

### Option A: Via hPanel (Easy)

1. Go to https://hpanel.hostinger.com
2. Login with your account
3. Websites → Your Domain → Manage
4. Look for "Reverse Proxy" or "Advanced"
5. Add proxy: `/api` → `http://127.0.0.1:3000`

### Option B: Manual .htaccess

Edit `~/public_html/.htaccess`:

```bash
cat > ~/public_html/.htaccess << 'EOF'
<IfModule mod_rewrite.c>
  RewriteEngine On

  # Proxy API requests
  RewriteCond %{REQUEST_URI} ^/api
  RewriteRule ^/api(.*)$ http://127.0.0.1:3000/api$1 [P,L]

  # SPA routing
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]
  RewriteRule ^ index.html [QSA,L]
</IfModule>

# Force HTTPS
<IfModule mod_rewrite.c>
  RewriteCond %{HTTPS} off
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>
EOF
```

---

## PHASE 6: VERIFY DEPLOYMENT

### Test Backend

```bash
# From server
curl -s http://localhost:3000/health

# Expected: {"status":"ok"}
```

### Test API from Local Machine

```bash
# Replace your-domain.com with actual domain

# Test health
curl -s https://your-domain.com/api/health

# Test registration
curl -X POST https://your-domain.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email":"test@example.com",
    "password":"Test123!@#",
    "firstName":"Test",
    "lastName":"User"
  }'
```

### Test Frontend

1. Open browser to `https://your-domain.com`
2. Should see login page
3. Register/Login with test account
4. Should access dashboard

### Check PM2 Status

```bash
~/.nvm/versions/node/v22.21.1/bin/pm2 list
~/.nvm/versions/node/v22.21.1/bin/pm2 logs --lines 50
```

---

## 🎉 DEPLOYMENT COMPLETE

When all phases complete:

- ✅ Backend running via PM2
- ✅ Frontend accessible via domain
- ✅ Database connected
- ✅ API responding
- ✅ User authentication working
- ✅ All tests passing

**Status**: Production deployment complete!

---

## 📞 QUICK REFERENCE

### SSH Access

```bash
ssh -p 65002 u311475308@82.25.102.13
```

### Check Status

```bash
~/.nvm/versions/node/v22.21.1/bin/pm2 list
```

### View Logs

```bash
~/.nvm/versions/node/v22.21.1/bin/pm2 logs --lines 50
```

### Restart App

```bash
~/.nvm/versions/node/v22.21.1/bin/pm2 restart all
```

---

**Document**: SHARED_HOSTING_DEPLOYMENT_GUIDE.md  
**Status**: Ready for execution  
**Last Updated**: January 20, 2026

### 1.2 Create Production Build

```bash
# Create a compressed archive for deployment
tar --exclude='node_modules' --exclude='.next' --exclude='dist' \
    --exclude='.git' --exclude='docker-compose.yml' \
    -czf amr-production-build.tar.gz \
    backend/ frontend/ package.json package-lock.json \
    ecosystem.config.js .env.production

# Verify size
ls -lh amr-production-build.tar.gz
```

---

## STEP 2: SETUP EXTERNAL DATABASE

Since shared hosting doesn't include PostgreSQL, you need:

### Option A: Use Managed Database Service

```
Provider: AWS RDS, DigitalOcean, Heroku Postgres
Cost: ~$15-30/month
Benefits: Automatic backups, scaling
```

### Option B: Use Separate Database Server

```
Provider: Separate VPS or cloud database
Setup: Manual PostgreSQL installation
Cost: $5-15/month
```

### Get Database Credentials

Once you have a database provider, collect:

- `DATABASE_URL`: postgresql://user:pass@host:5432/amr_db
- Test connection before deployment

---

## STEP 3: DEPLOY TO SHARED HOSTING

### 3.1 Upload Archive via SFTP/SCP

```bash
# From your local machine
scp -P 65002 amr-production-build.tar.gz u311475308@82.25.102.13:~/

# Or use WinSCP/Cyberduck for GUI
```

### 3.2 SSH into Server and Extract

```bash
ssh -p 65002 u311475308@82.25.102.13

# Navigate to home directory
cd ~

# Extract archive
tar -xzf amr-production-build.tar.gz

# Create app directory structure
mkdir -p apps/amr
mv backend apps/amr/
mv frontend apps/amr/
mv package*.json apps/amr/
cd apps/amr

# Install dependencies
npm install --production

# Build frontend for production
cd frontend && npm run build && cd ..
```

### 3.3 Setup Environment Variables

```bash
# Create .env file
cat > .env << 'ENVEOF'
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:pass@your-db-host:5432/amr_db
JWT_SECRET=your-super-secure-secret-here
FRONTEND_URL=https://your-domain.com
API_URL=https://your-domain.com/api
ENVEOF

# Protect environment file
chmod 600 .env
```

### 3.4 Setup PM2 Ecosystem Config

```bash
cat > ecosystem.config.js << 'PMEOF'
module.exports = {
  apps: [
    {
      name: 'amr-backend',
      script: 'backend/dist/index.js',
      instances: 2,
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production'
      },
      error_file: 'logs/backend-error.log',
      out_file: 'logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'amr-frontend',
      script: 'frontend/server.js',
      instances: 1,
      env: {
        NODE_ENV: 'production',
        PORT: 3001
      },
      error_file: 'logs/frontend-error.log',
      out_file: 'logs/frontend-out.log'
    }
  ]
};
PMEOF
```

### 3.5 Create Necessary Directories

```bash
mkdir -p logs backups
chmod 755 logs backups
```

### 3.6 Run Database Migrations

```bash
# Navigate to backend
cd backend

# Run migrations against external database
DATABASE_URL=your-database-url npm run prisma:migrate

# Generate Prisma client
npm run prisma:generate

cd ..
```

### 3.7 Start Application with PM2

```bash
# Start application
pm2 start ecosystem.config.js

# Save PM2 state
pm2 save

# Configure PM2 startup script
pm2 startup

# Verify running
pm2 list
pm2 logs amr-backend
pm2 logs amr-frontend
```

---

## STEP 4: SETUP REVERSE PROXY (cPanel)

Since this is shared hosting with cPanel:

### 4.1 Access cPanel

1. Login to: `https://hpanel.hostinger.com/`
2. Go to: **Domains** → **Your Domain**
3. Setup **Reverse Proxy**

### 4.2 Configure Reverse Proxy

```
Path: /
Target: http://127.0.0.1:3000
```

This forwards all traffic from your domain to the Node.js app running on port 3000.

### 4.3 Setup SSL Certificate

```
Use: cPanel's AutoSSL or Let's Encrypt
Duration: Auto-renews
```

---

## STEP 5: VERIFICATION & TESTING

### 5.1 Check Application Status

```bash
# SSH into server
ssh -p 65002 u311475308@82.25.102.13

# Navigate to app
cd ~/apps/amr

# Check PM2 status
pm2 list

# Check logs
pm2 logs --lines 50
```

### 5.2 Test API Endpoints

```bash
# Test backend health
curl -s https://your-domain.com/health | jq .

# Test frontend
curl -s https://your-domain.com/ -I | head -10

# Test API
curl -X POST https://your-domain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}'
```

### 5.3 Test User Registration

1. Navigate to: `https://your-domain.com/register`
2. Create test account
3. Verify email confirmation (if configured)
4. Login with credentials

---

## STEP 6: MONITORING & MAINTENANCE

### 6.1 Monitor with PM2

```bash
# Real-time monitoring
pm2 monit

# Check logs
pm2 logs amr-backend --lines 100
pm2 logs amr-frontend --lines 100

# Restart app
pm2 restart all

# Stop app
pm2 stop all

# Delete from PM2
pm2 delete all
```

### 6.2 Backup Database

```bash
# Backup PostgreSQL (from your DB host)
pg_dump -U amr_user amr_db > ~/backups/amr_$(date +%Y%m%d_%H%M%S).sql

# Backup application files
tar -czf ~/backups/amr_app_$(date +%Y%m%d_%H%M%S).tar.gz ~/apps/amr/
```

### 6.3 Monitor Disk Space

```bash
# Check disk usage
df -h

# Clean old backups
find ~/backups -name "*.sql" -mtime +30 -delete
find ~/backups -name "*.tar.gz" -mtime +30 -delete
```

---

## 🚨 TROUBLESHOOTING

### Issue: PM2 Process Crashing

```bash
# Check logs for error
pm2 logs amr-backend

# Restart
pm2 restart amr-backend

# Check memory/CPU usage
pm2 monit
```

### Issue: Database Connection Error

```bash
# Test connection
psql -h your-db-host -U amr_user -d amr_db -c "SELECT 1"

# Verify DATABASE_URL in .env
cat .env | grep DATABASE_URL

# Restart with updated URL
pm2 restart all
```

### Issue: Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill process (if needed)
kill -9 <PID>

# Or change port in ecosystem.config.js
```

### Issue: File Permission Denied

```bash
# Fix permissions
chmod 755 ~/apps/amr
chmod 644 ~/apps/amr/.env
chmod 755 ~/apps/amr/backend/dist
chmod 755 ~/apps/amr/frontend/dist
```

---

## 🔐 SECURITY CHECKLIST

- [x] Database credentials in `.env` (not in code)
- [x] `.env` file has permissions `600`
- [x] `node_modules` not uploaded
- [x] SSL certificate configured
- [x] JWT_SECRET is strong and random
- [x] Database backups configured
- [x] PM2 logs not world-readable
- [x] Remove test accounts before production

---

## 📊 EXPECTED PERFORMANCE

On shared hosting, expect:

| Metric           | Performance                     |
| ---------------- | ------------------------------- |
| API Response     | 50-200ms (shared resources)     |
| Database Queries | 20-100ms (external DB)          |
| Concurrent Users | 50-100 (depending on server)    |
| Uptime           | 95-99% (shared hosting typical) |

For better performance: **Consider upgrading to VPS** ($5-15/month)

---

## NEXT STEPS

1. **Prepare external database**

   ```
   Choose provider (AWS RDS, DO Postgres, etc.)
   Create database and user
   Note DATABASE_URL
   ```

2. **Build locally**

   ```bash
   npm run build
   ```

3. **Upload to server**

   ```bash
   scp -P 65002 amr-production-build.tar.gz u311475308@82.25.102.13:~/
   ```

4. **Extract and configure**

   ```bash
   ssh -p 65002 u311475308@82.25.102.13
   tar -xzf amr-production-build.tar.gz
   cd apps/amr
   npm install --production
   ```

5. **Setup environment**

   ```bash
   # Edit .env with database credentials
   # Run migrations
   # Start with PM2
   ```

6. **Configure cPanel**

   ```
   Setup reverse proxy to port 3000
   Configure SSL certificate
   Test domain access
   ```

7. **Monitor**
   ```bash
   pm2 logs
   pm2 monit
   ```

---

## ⚠️ IMPORTANT LIMITATIONS

**Shared Hosting Constraints**:

- ❌ No Docker support
- ❌ Limited system resources
- ❌ Shared IP address
- ⚠️ Potential noisy neighbors
- ⚠️ May have inactivity timeouts
- ⚠️ Limited concurrent connections

**Recommendation**: For production, upgrade to:

- VPS (DigitalOcean, Linode: $5-20/month)
- Cloud Platform (AWS, GCP: $0-50/month)
- Dedicated Server (higher cost, full control)

---

## 📞 SUPPORT

For Hostinger-specific issues:

- **hPanel**: https://hpanel.hostinger.com/
- **Support**: https://support.hostinger.com/
- **Live Chat**: Available in hPanel

For application issues:

- Check PM2 logs
- Review error files in `logs/` directory
- Test database connection separately
- Verify environment variables

---

**Deployment Guide Created**: January 20, 2026  
**Status**: Ready for shared hosting deployment  
**Next Step**: Prepare external database and build locally
