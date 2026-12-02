# ⚡ QUICK DEPLOYMENT REFERENCE

**Use this document for fast deployment execution**

---

## 🚀 AUTOMATED DEPLOYMENT (RECOMMENDED)

### Step 1: Create Database (15 min)

**Option A: Supabase (Free - Recommended)**

```bash
# 1. Go to: https://supabase.com
# 2. Create account with GitHub
# 3. Create new project
# 4. Wait for initialization
# 5. Copy connection string:
# postgresql://postgres.[project-id].supabase.co:5432/postgres?password=...
```

**Option B: Neon (Free)**

```bash
# 1. Go to: https://neon.tech
# 2. Create account
# 3. Create project
# 4. Copy connection string
```

**Option C: AWS RDS**

```bash
# 1. Create AWS account
# 2. RDS → Create Database → PostgreSQL
# 3. Get endpoint: xyz.rds.amazonaws.com
```

### Step 2: Run Deployment

```bash
cd /Users/7artsstudio/AMR

# Make script executable (if needed)
chmod +x deploy-to-shared-hosting.sh

# Run deployment
bash deploy-to-shared-hosting.sh
```

### Step 3: When Prompted, Enter:

```
Domain: your-domain.com (or subdomain.yourdomain.com)
Database URL: postgresql://user:pass@host:5432/dbname
JWT Secret: Press Enter to auto-generate
```

### Step 4: Wait for completion

- Phase 1: Validation (5 min)
- Phase 2: Build (10 min)
- Phase 3: Package (5 min)
- Phase 4: Upload (5 min)
- Phase 5-10: Server setup (60 min)

**Total**: ~2 hours

### Step 5: Verify Deployment

```bash
# After deployment completes:
# 1. Open browser to: https://your-domain.com
# 2. Create test account
# 3. Login and verify dashboard
# 4. Create test batch
# 5. Check for errors in logs
```

---

## 🔧 MANUAL DEPLOYMENT (STEP-BY-STEP)

If automated deployment doesn't work or you prefer manual control:

### Local Preparation (30 min)

```bash
cd /Users/7artsstudio/AMR

# Run tests
bash e2e-test-simplified.sh
# Expected: 10/10 PASSING

# Build applications
cd backend && npm run build
cd ../frontend && npm run build

# Create archive
cd ..
tar --exclude='node_modules' --exclude='dist' --exclude='.git' \
    -czf amr-prod.tar.gz backend/dist backend/package.json \
    backend/package-lock.json frontend/dist frontend/package.json \
    frontend/package-lock.json
```

### Upload to Server (10 min)

```bash
# Upload archive
scp -P 65002 amr-prod.tar.gz u311475308@82.25.102.13:~/

# Upload .env template
scp -P 65002 ~/amr-env u311475308@82.25.102.13:~/
```

### Server Setup (60 min)

```bash
# SSH into server
ssh -p 65002 u311475308@82.25.102.13
# Password: YE2025!!!ssh

# Extract
mkdir -p ~/apps/amr
cd ~/apps/amr
tar -xzf ~/amr-prod.tar.gz

# Install dependencies
cd backend && npm install --production
cd ../frontend && npm install --production

# Setup environment
cd ~/apps/amr/backend
cat > .env << 'EOF'
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://...
JWT_SECRET=$(openssl rand -base64 32)
API_URL=https://your-domain.com/api
FRONTEND_URL=https://your-domain.com
EOF

chmod 600 .env

# Setup PM2
cd ~/apps/amr
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'amr-api',
    script: './backend/dist/index.js',
    instances: 2,
    exec_mode: 'cluster',
    cwd: '/home/u311475308/apps/amr',
    env: { NODE_ENV: 'production', PORT: 3000 },
    error_file: '/home/u311475308/apps/amr/logs/error.log',
    out_file: '/home/u311475308/apps/amr/logs/out.log'
  }]
};
EOF

# Start application
~/.nvm/versions/node/v22.21.1/bin/pm2 start ecosystem.config.js
~/.nvm/versions/node/v22.21.1/bin/pm2 startup
~/.nvm/versions/node/v22.21.1/bin/pm2 save

# Deploy frontend
cp -r frontend/dist/* ~/public_html/

# Create routing
cat > ~/public_html/.htaccess << 'EOF'
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{REQUEST_URI} ^/api
  RewriteRule ^/api(.*)$ http://127.0.0.1:3000/api$1 [P,L]
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]
  RewriteRule ^ index.html [QSA,L]
</IfModule>
EOF
```

### Verify

```bash
# From server
curl -s http://localhost:3000/health

# From local machine
curl -s https://your-domain.com/api/health
```

---

## 🔍 VERIFICATION CHECKLIST

After deployment, verify:

```bash
# Check PM2 status
ssh -p 65002 u311475308@82.25.102.13 \
    "~/.nvm/versions/node/v22.21.1/bin/pm2 list"
# Expected: 2 processes in "online" status

# Check backend health
curl -s https://your-domain.com/api/health | jq

# Check frontend loads
curl -s https://your-domain.com/index.html | head -5

# Create test user
curl -X POST https://your-domain.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","firstName":"Test","lastName":"User"}'

# Login
curl -X POST https://your-domain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'

# Open browser
open https://your-domain.com
# Should see login page
```

---

## 🆘 COMMON ISSUES & QUICK FIXES

### Issue: "Connection refused"

**Fix**: Backend not running

```bash
ssh -p 65002 u311475308@82.25.102.13
~/.nvm/versions/node/v22.21.1/bin/pm2 restart all
~/.nvm/versions/node/v22.21.1/bin/pm2 logs --lines 50
```

### Issue: "Database connection failed"

**Fix**: Check connection string

```bash
# SSH to server
ssh -p 65002 u311475308@82.25.102.13
cat ~/apps/amr/backend/.env | grep DATABASE_URL

# Test connection
psql "your-connection-string" -c "SELECT 1"
```

### Issue: Frontend returns 404

**Fix**: Files not deployed

```bash
ssh -p 65002 u311475308@82.25.102.13
ls -la ~/public_html/index.html
# If missing, redeploy:
cp -r ~/apps/amr/frontend/dist/* ~/public_html/
```

### Issue: API returns CORS error

**Fix**: Check API_URL in frontend .env

```bash
# SSH to server
ssh -p 65002 u311475308@82.25.102.13
cat ~/public_html/index.html | grep -i "api"
# Should have correct domain in configuration
```

### Issue: Port 3000 in use

**Fix**: Kill existing process and restart

```bash
ssh -p 65002 u311475308@82.25.102.13
lsof -i :3000
kill -9 <PID>
~/.nvm/versions/node/v22.21.1/bin/pm2 restart all
```

---

## 📊 MONITORING AFTER DEPLOYMENT

### Daily Check

```bash
ssh -p 65002 u311475308@82.25.102.13

# Check status
~/.nvm/versions/node/v22.21.1/bin/pm2 list

# View logs (last 50 lines)
~/.nvm/versions/node/v22.21.1/bin/pm2 logs --lines 50

# Check memory usage
~/.nvm/versions/node/v22.21.1/bin/pm2 monit
```

### Weekly Maintenance

```bash
# Backup database
pg_dump -h host -U user -d dbname > ~/backups/amr-$(date +%Y%m%d).sql
gzip ~/backups/amr-*.sql

# Check disk usage
df -h ~/

# Review error logs
tail -100 ~/apps/amr/logs/error.log

# Check SSL certificate
echo | openssl s_client -servername your-domain.com -connect your-domain.com:443 2>/dev/null | \
    openssl x509 -noout -dates
```

### Monthly Review

```bash
# Update dependencies (optional)
cd ~/apps/amr/backend
npm update --save
npm run build
~/.nvm/versions/node/v22.21.1/bin/pm2 restart amr-api

# Security audit
curl -s https://your-domain.com/.env
# Should return 404

curl -s https://your-domain.com/.git
# Should return 404

# Database backup
pg_dump ... > ~/backups/amr-monthly-$(date +%Y%m%d).sql
```

---

## 🔐 POST-DEPLOYMENT SECURITY

### Verify Security

```bash
# Check .env not accessible
curl -s https://your-domain.com/backend/.env
# Should return 404

# Check git repo not exposed
curl -s https://your-domain.com/.git
# Should return 404

# Check SSL active
curl -vI https://your-domain.com 2>&1 | grep SSL
# Should show "SSL certificate verify ok"

# Check HTTPS redirect
curl -I http://your-domain.com | grep -i location
# Should redirect to https://
```

### Configure Backups

```bash
# SSH to server
ssh -p 65602 u311475308@82.25.102.13

# Add cron job for daily backups
(crontab -l 2>/dev/null; echo "0 2 * * * pg_dump -h host -U user dbname > ~/backups/amr-\$(date +\\%Y\\%m\\%d).sql") | crontab -

# Cleanup old backups (keep 30 days)
0 3 * * * find ~/backups -mtime +30 -delete
```

---

## 📞 QUICK REFERENCE COMMANDS

### SSH

```bash
ssh -p 65002 u311475308@82.25.102.13
```

### Navigation

```bash
cd ~/apps/amr  # Application directory
cd ~/public_html  # Web root
cd ~/apps/amr/logs  # Log files
cd ~/backups  # Database backups
```

### PM2 Commands

```bash
~/.nvm/versions/node/v22.21.1/bin/pm2 list  # Status
~/.nvm/versions/node/v22.21.1/bin/pm2 logs  # Logs
~/.nvm/versions/node/v22.21.1/bin/pm2 restart all  # Restart
~/.nvm/versions/node/v22.21.1/bin/pm2 stop all  # Stop
~/.nvm/versions/node/v22.21.1/bin/pm2 start ecosystem.config.js  # Start
```

### Testing

```bash
curl -s https://your-domain.com/api/health | jq  # Health check
curl -s https://your-domain.com/  # Frontend
psql $DATABASE_URL -c "SELECT count(*) FROM users;"  # DB check
```

---

**Quick Deployment Guide Created**: January 20, 2026  
**Use this document for fast reference during deployment**
