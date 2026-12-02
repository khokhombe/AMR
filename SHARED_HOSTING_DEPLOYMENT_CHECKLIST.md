# ✅ SHARED HOSTING DEPLOYMENT CHECKLIST

**Target**: Hostinger Shared Hosting  
**Host**: u311475308@82.25.102.13:65002  
**Status**: Ready for deployment

---

## 📋 PRE-DEPLOYMENT (Local)

### Step 1: Prepare Application Build

- [ ] Verify all tests passing locally

  ```bash
  /Users/7artsstudio/AMR/e2e-test-simplified.sh
  ```

- [ ] Build backend

  ```bash
  npm run build:backend
  ```

- [ ] Build frontend

  ```bash
  npm run build:frontend
  ```

- [ ] Verify builds exist
  ```bash
  ls -la backend/dist/
  ls -la frontend/dist/
  ```

### Step 2: Prepare Deployment Package

- [ ] Create compressed archive

  ```bash
  tar --exclude='node_modules' --exclude='.next' --exclude='dist' \
      --exclude='.git' --exclude='docker-compose.yml' \
      -czf amr-production-build.tar.gz \
      backend/ frontend/ package.json package-lock.json \
      ecosystem.config.js .env.production
  ```

- [ ] Verify archive size and contents
  ```bash
  ls -lh amr-production-build.tar.gz
  tar -tzf amr-production-build.tar.gz | head -20
  ```

### Step 3: Setup External Database

- [ ] Choose database provider
  - [ ] AWS RDS
  - [ ] DigitalOcean PostgreSQL
  - [ ] Heroku Postgres
  - [ ] Other: ******\_******

- [ ] Create PostgreSQL database
  - [ ] Database name: amr_db
  - [ ] Username: amr_user
  - [ ] Password: (secure, saved)
  - [ ] Host: (noted)
  - [ ] Port: 5432

- [ ] Get connection string

  ```
  DATABASE_URL=postgresql://user:pass@host:5432/amr_db
  ```

- [ ] Test connection locally
  ```bash
  psql postgresql://user:pass@host:5432/amr_db -c "SELECT version();"
  ```

### Step 4: Prepare Configuration

- [ ] Create production `.env` file with database credentials

  ```
  NODE_ENV=production
  PORT=3000
  DATABASE_URL=postgresql://...
  JWT_SECRET=<random-strong-secret>
  FRONTEND_URL=https://your-domain.com
  API_URL=https://your-domain.com/api
  ```

- [ ] Prepare `ecosystem.config.js` for PM2

---

## 🚀 DEPLOYMENT EXECUTION (Server)

### Step 1: Upload Files to Server

- [ ] Upload archive via SCP/SFTP

  ```bash
  scp -P 65002 amr-production-build.tar.gz u311475308@82.25.102.13:~/
  ```

- [ ] Verify upload
  ```bash
  ssh -p 65002 u311475308@82.25.102.13 "ls -lh ~/amr-production-build.tar.gz"
  ```

### Step 2: Extract and Setup

- [ ] SSH into server

  ```bash
  ssh -p 65002 u311475308@82.25.102.13
  ```

- [ ] Extract archive

  ```bash
  tar -xzf amr-production-build.tar.gz
  ```

- [ ] Create app directory

  ```bash
  mkdir -p ~/apps/amr
  mv backend ~/apps/amr/
  mv frontend ~/apps/amr/
  mv package*.json ~/apps/amr/
  cd ~/apps/amr
  ```

- [ ] Install dependencies

  ```bash
  npm install --production
  ```

- [ ] Build frontend for production
  ```bash
  cd frontend && npm run build && cd ..
  ```

### Step 3: Configure Environment

- [ ] Create .env file with database credentials

  ```bash
  cat > .env << 'EOF'
  NODE_ENV=production
  PORT=3000
  DATABASE_URL=postgresql://...
  JWT_SECRET=...
  FRONTEND_URL=https://your-domain.com
  API_URL=https://your-domain.com/api
  EOF
  ```

- [ ] Set file permissions
  ```bash
  chmod 600 .env
  chmod 755 .
  chmod 755 backend
  chmod 755 frontend
  ```

### Step 4: Setup PM2

- [ ] Create ecosystem.config.js

  ```bash
  cat > ecosystem.config.js << 'EOF'
  module.exports = {
    apps: [
      {
        name: 'amr-backend',
        script: 'backend/dist/index.js',
        instances: 2,
        exec_mode: 'cluster',
        env: { NODE_ENV: 'production' },
        error_file: 'logs/backend-error.log',
        out_file: 'logs/backend-out.log'
      }
    ]
  };
  EOF
  ```

- [ ] Create logs directory
  ```bash
  mkdir -p logs
  chmod 755 logs
  ```

### Step 5: Database Setup

- [ ] Create Prisma schema (if not included)

  ```bash
  npm run prisma:generate
  ```

- [ ] Run migrations

  ```bash
  npm run prisma:migrate
  ```

- [ ] Verify database connection
  ```bash
  npm run prisma:studio
  # Or test with: node -e "const { PrismaClient } = require('@prisma/client'); const prisma = new PrismaClient(); prisma.$disconnect();"
  ```

### Step 6: Start Application

- [ ] Start with PM2

  ```bash
  pm2 start ecosystem.config.js
  ```

- [ ] Save PM2 state

  ```bash
  pm2 save
  ```

- [ ] Configure PM2 startup

  ```bash
  pm2 startup
  ```

- [ ] Verify running
  ```bash
  pm2 list
  pm2 logs --lines 50
  ```

### Step 7: cPanel Configuration

- [ ] Login to hPanel
  - [ ] URL: https://hpanel.hostinger.com/
  - [ ] User: u311475308
  - [ ] Password: (in hPanel)

- [ ] Setup Reverse Proxy
  - [ ] Go to: Domains → Your Domain
  - [ ] Add Reverse Proxy
  - [ ] Target: http://127.0.0.1:3000
  - [ ] Path: /

- [ ] Configure SSL Certificate
  - [ ] Use: AutoSSL or Let's Encrypt
  - [ ] Status: Active/Renewing

- [ ] Setup Domain
  - [ ] DNS: Point to server IP
  - [ ] A Record: server IP
  - [ ] CNAME: (if needed)

---

## ✅ POST-DEPLOYMENT VERIFICATION

### Step 1: Check Application Status

- [ ] Verify PM2 processes

  ```bash
  pm2 list
  ```

- [ ] Check logs for errors

  ```bash
  pm2 logs amr-backend --lines 100
  pm2 logs amr-frontend --lines 100
  ```

- [ ] Check memory/CPU usage
  ```bash
  pm2 monit
  ```

### Step 2: Test API Endpoints

- [ ] Test backend health

  ```bash
  curl -s https://your-domain.com/health
  ```

- [ ] Test frontend

  ```bash
  curl -s https://your-domain.com/ -I
  ```

- [ ] Test API endpoint
  ```bash
  curl -X POST https://your-domain.com/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@example.com","password":"test123"}'
  ```

### Step 3: Test User Flows

- [ ] Navigate to domain: `https://your-domain.com`
- [ ] Test registration
  - [ ] Go to `/register`
  - [ ] Create test account
  - [ ] Verify no errors
- [ ] Test login
  - [ ] Go to `/login`
  - [ ] Login with test account
  - [ ] Verify dashboard loads

- [ ] Test batch creation
  - [ ] Create new batch
  - [ ] Verify batch appears in list
  - [ ] Verify database record created

### Step 4: Verify SSL Certificate

- [ ] Check certificate validity

  ```bash
  curl -vI https://your-domain.com 2>&1 | grep -E "certificate|SSL"
  ```

- [ ] Verify HTTPS redirect
  ```bash
  curl -I http://your-domain.com | grep -E "301|302|Location"
  ```

### Step 5: Verify Database

- [ ] Test database connection

  ```bash
  psql postgresql://user:pass@host:5432/amr_db -c "SELECT count(*) FROM users;"
  ```

- [ ] Check tables created

  ```bash
  psql postgresql://user:pass@host:5432/amr_db -c "\dt"
  ```

- [ ] Verify test data
  ```bash
  psql postgresql://user:pass@host:5432/amr_db -c "SELECT * FROM users LIMIT 1;"
  ```

---

## 🔒 SECURITY VERIFICATION

- [ ] Verify .env not accessible

  ```bash
  curl -s https://your-domain.com/.env
  # Should return 404
  ```

- [ ] Verify sensitive files not accessible
  - [ ] `/.git` → 404
  - [ ] `/package-lock.json` → 404
  - [ ] `/ecosystem.config.js` → 404

- [ ] Check SSL certificate

  ```bash
  echo | openssl s_client -servername your-domain.com -connect your-domain.com:443 2>/dev/null | openssl x509 -noout -dates
  ```

- [ ] Verify no debug mode
  ```bash
  curl -s https://your-domain.com/debug
  # Should return 404
  ```

---

## 📊 MONITORING SETUP

- [ ] Setup PM2 logs monitoring

  ```bash
  pm2 logs --format json >> ~/logs/pm2-monitor.log
  ```

- [ ] Setup backup schedule

  ```bash
  # Backup database daily at 2 AM
  0 2 * * * pg_dump -h host -U user amr_db > ~/backups/amr_$(date +\%Y\%m\%d).sql
  ```

- [ ] Setup log rotation
  ```bash
  # Remove logs older than 30 days
  0 3 * * * find ~/logs -name "*.log" -mtime +30 -delete
  ```

---

## 🆘 TROUBLESHOOTING CHECKLIST

### If Application Not Responding

- [ ] Check PM2 status

  ```bash
  pm2 list
  ```

- [ ] Restart application

  ```bash
  pm2 restart all
  ```

- [ ] Check logs

  ```bash
  pm2 logs --lines 100
  ```

- [ ] Verify database connection
  ```bash
  psql $DATABASE_URL -c "SELECT 1"
  ```

### If Database Connection Fails

- [ ] Verify DATABASE_URL in .env

  ```bash
  cat .env | grep DATABASE_URL
  ```

- [ ] Test connection string

  ```bash
  psql postgresql://user:pass@host:5432/amr_db
  ```

- [ ] Check firewall rules (if applicable)
- [ ] Verify database server is running
- [ ] Verify credentials are correct

### If Ports Already in Use

- [ ] Find process using port 3000

  ```bash
  lsof -i :3000
  ```

- [ ] Kill process

  ```bash
  kill -9 <PID>
  ```

- [ ] Change port in ecosystem.config.js
- [ ] Restart PM2

### If Disk Space Issues

- [ ] Check disk usage

  ```bash
  df -h
  ```

- [ ] Clean old backups

  ```bash
  find ~/backups -mtime +30 -delete
  ```

- [ ] Clean logs
  ```bash
  find ~/logs -mtime +7 -delete
  ```

---

## 📈 MONITORING & MAINTENANCE

### Daily Tasks

- [ ] Check application logs
- [ ] Verify no errors in PM2
- [ ] Monitor disk usage

### Weekly Tasks

- [ ] Backup database
- [ ] Review error logs
- [ ] Check server load
- [ ] Verify SSL certificate (not expired)

### Monthly Tasks

- [ ] Update security patches
- [ ] Review application performance
- [ ] Clean old backups (>30 days)
- [ ] Test disaster recovery procedure

---

## 🎉 DEPLOYMENT COMPLETE

Once all checkboxes are complete:

- ✅ Application is deployed
- ✅ Database is connected
- ✅ All endpoints tested
- ✅ SSL certificate active
- ✅ Monitoring configured
- ✅ Backups scheduled

**Status: READY FOR PRODUCTION**

---

## 📞 QUICK REFERENCE COMMANDS

### SSH Connection

```bash
ssh -p 65002 u311475308@82.25.102.13
```

### Navigate to App

```bash
cd ~/apps/amr
```

### Check Status

```bash
pm2 list
pm2 logs --lines 50
pm2 monit
```

### Restart Application

```bash
pm2 restart all
```

### View Environment

```bash
cat .env
```

### View Logs

```bash
tail -f logs/backend-*.log
```

### Database Access

```bash
psql $DATABASE_URL -c "SELECT * FROM users;"
```

---

**Checklist Created**: January 20, 2026  
**Target**: Hostinger Shared Hosting  
**Status**: Ready for deployment execution
