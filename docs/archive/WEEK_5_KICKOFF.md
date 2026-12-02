# 🎯 Week 5: Production Infrastructure - KICKOFF

**Status**: Ready to Execute  
**Date**: January 19, 2026  
**Previous Phase**: Week 4 Multi-Tenancy Hardening (COMPLETE ✅)  
**Next Goal**: Deploy platform to production on AWS

---

## 📋 Quick Overview

You have completed all development work (Weeks 1-4). Now it's time to deploy to production and set up the infrastructure for paying customers.

### What's Ahead

- Deploy backend and frontend to AWS
- Set up automated CI/CD pipeline
- Configure SSL/TLS certificates
- Set up monitoring and alerting
- Automate backups and disaster recovery

### Timeline

**2-3 weeks** (14 working days) to production-ready

### Cost

**~$100/month** for AWS infrastructure (EC2, RDS, Redis)

---

## 🏗️ Infrastructure Architecture

```
┌──────────────────────────────────────┐
│      React Frontend (Nginx)          │
│      https://yourdomain.com          │
└────────────────┬─────────────────────┘
                 │
┌────────────────▼─────────────────────┐
│     Node.js Backend (Express)        │
│     api.yourdomain.com               │
└────────────────┬─────────────────────┘
                 │
     ┌───────────┼───────────┐
     │           │           │
┌────▼────┐  ┌──▼────┐  ┌──▼──────┐
│PostgreSQL│  │ Redis │  │ Sentry  │
│   RDS    │  │ Cache │  │ Logging │
└──────────┘  └───────┘  └─────────┘
```

---

## 📍 Phase 1: AWS Infrastructure Setup

### Step 1.1: AWS Account Setup (30 minutes)

```bash
# If you don't have AWS account yet:
# 1. Go to https://aws.amazon.com
# 2. Create new account
# 3. Set up billing alerts
# 4. Create IAM user for programmatic access

# Configure AWS CLI
aws configure
# Enter:
# - AWS Access Key ID: [from IAM user]
# - AWS Secret Access Key: [from IAM user]
# - Default region: us-east-1
# - Default output format: json
```

### Step 1.2: Create RDS PostgreSQL Database (15 minutes)

```bash
# AWS Console → RDS → Create Database
# Configuration:
# - Engine: PostgreSQL 15
# - Instance class: db.t3.micro (free tier eligible)
# - Allocated storage: 20 GB
# - DB instance identifier: mmop-prod-db
# - Master username: mmopuser
# - Auto-generate password
# - Multi-AZ: Yes (for production)
# - Backup retention: 30 days
# - Backup window: 03:00 UTC
# - Maintenance window: 04:00 UTC

# After creation, note:
# - Endpoint: mmop-prod-db.xxxxx.us-east-1.rds.amazonaws.com
# - Port: 5432
# - Database name: mmop
```

### Step 1.3: Create ElastiCache Redis Cluster (10 minutes)

```bash
# AWS Console → ElastiCache → Create cluster
# Configuration:
# - Cluster engine: Redis
# - Node type: cache.t3.micro
# - Number of nodes: 1 (scale later)
# - Cluster name: mmop-prod-redis
# - Port: 6379
# - Parameter group: default.redis7
# - Automatic failover: Yes

# After creation, note:
# - Endpoint: mmop-prod-redis.xxxxx.cache.amazonaws.com
# - Port: 6379
```

### Step 1.4: Create EC2 Instance (20 minutes)

```bash
# AWS Console → EC2 → Launch Instance
# Configuration:
# - AMI: Ubuntu 22.04 LTS
# - Instance type: t3.medium (2 vCPU, 4GB RAM)
# - Key pair: Create new (save locally as mmop.pem)
# - Network: Default VPC
# - Security group: Create new
#   - Inbound rules:
#     - SSH (22) from your IP
#     - HTTP (80) from anywhere
#     - HTTPS (443) from anywhere
#     - Custom TCP (4000) from anywhere [backend]
# - Storage: 50 GB gp3
# - Tags: Name=mmop-prod, Environment=production

# After creation:
# 1. Allocate Elastic IP
# 2. Associate with EC2 instance
# 3. Note: Public IP address

# Connect to EC2:
ssh -i mmop.pem ubuntu@<public-ip>

# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
sudo apt install docker.io docker-compose -y
sudo usermod -aG docker ubuntu
```

### Step 1.5: Configure Security Groups

```bash
# RDS Security Group:
# Inbound: PostgreSQL (5432) from EC2 security group

# Redis Security Group:
# Inbound: Redis (6379) from EC2 security group

# EC2 Security Group:
# Inbound:
#   - SSH (22) from your IP (restrictive)
#   - HTTP (80) from anywhere (0.0.0.0/0)
#   - HTTPS (443) from anywhere (0.0.0.0/0)
#   - Custom TCP (4000) from anywhere (backend API)
# Outbound: All traffic to anywhere
```

---

## 🚀 Phase 2: Application Deployment

### Step 2.1: Clone Repository & Configure

```bash
# SSH into EC2 instance
ssh -i mmop.pem ubuntu@<public-ip>

# Clone repository
git clone https://github.com/yourusername/AMR.git
cd AMR

# Create .env.production file
cat > .env.production << 'EOF'
NODE_ENV=production
DATABASE_URL=postgresql://mmopuser:PASSWORD@mmop-prod-db.xxxxx.us-east-1.rds.amazonaws.com:5432/mmop
REDIS_URL=redis://:PASSWORD@mmop-prod-redis.xxxxx.cache.amazonaws.com:6379
JWT_SECRET=$(openssl rand -base64 32)
SENTRY_DSN=https://YOUR_SENTRY_KEY@sentry.io/PROJECT_ID
API_PORT=4000
LOG_LEVEL=info
CORS_ORIGIN=https://yourdomain.com
EOF

# Update with your actual values:
# - RDS endpoint
# - RDS password
# - Redis endpoint
# - Redis password (if set)
# - Sentry DSN (optional, can add later)
```

### Step 2.2: Deploy Backend

```bash
cd /AMR/backend

# Run database migrations
npm run prisma:migrate

# Build Docker image
docker build -t mmop-backend:latest .

# Start backend service
docker run -d \
  --name mmop-backend \
  --env-file ../.env.production \
  -p 4000:4000 \
  mmop-backend:latest

# Verify backend is running
curl http://localhost:4000/health
# Should return: {"status": "healthy"}
```

### Step 2.3: Deploy Frontend

```bash
cd /AMR/frontend

# Build production frontend
npm run build
# Creates: dist/ folder with static files

# Configure Nginx
sudo apt install nginx certbot python3-certbot-nginx -y

# Create Nginx config
sudo cat > /etc/nginx/sites-available/default << 'EOF'
upstream backend {
    server 127.0.0.1:4000;
}

server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    root /var/www/frontend/dist;

    # Frontend routes
    location / {
        try_files $uri /index.html;
        expires 1h;
    }

    # API proxy
    location /api/ {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css text/javascript application/json;
    gzip_min_length 1000;
}
EOF

# Copy frontend files
sudo mkdir -p /var/www/frontend
sudo cp -r dist/* /var/www/frontend/dist/
sudo chown -R www-data:www-data /var/www/frontend

# Restart Nginx
sudo systemctl restart nginx

# Verify it's running
curl http://localhost
# Should return your React app HTML
```

---

## 🔒 Phase 3: SSL & Domain Setup

### Step 3.1: Register Domain

```bash
# Option 1: AWS Route 53
# - Go to AWS Console → Route 53 → Registered domains
# - Register new domain (e.g., yourdomain.com)

# Option 2: Existing domain registrar
# - Go to DNS settings
# - Point nameservers to AWS Route 53

# For this example: yourdomain.com
```

### Step 3.2: Set Up HTTPS

```bash
# SSH into EC2
ssh -i mmop.pem ubuntu@<public-ip>

# Update Nginx config with domain
sudo nano /etc/nginx/sites-available/default
# Change: server_name _; → server_name yourdomain.com;

# Get SSL certificate from Let's Encrypt
sudo certbot --nginx -d yourdomain.com

# Follow prompts:
# - Enter email address
# - Agree to terms
# - Choose auto-renewal

# Verify certificate is installed
curl https://yourdomain.com
# Should return React app (no SSL errors)
```

### Step 3.3: Configure DNS

```bash
# If using Route 53:
# 1. Go to AWS Console → Route 53 → Hosted zones
# 2. Create hosted zone for yourdomain.com
# 3. Create A record:
#    - Name: yourdomain.com
#    - Type: A
#    - Value: <Elastic IP of EC2>
# 4. Create CNAME for API (optional):
#    - Name: api.yourdomain.com
#    - Type: CNAME
#    - Value: yourdomain.com

# Test DNS resolution
nslookup yourdomain.com
# Should return your EC2 IP address
```

---

## 📊 Phase 4: Monitoring & Alerting

### Step 4.1: Sentry Setup (Error Tracking)

```bash
# Create Sentry account
# Go to https://sentry.io → Sign up → Create project → Node.js

# After project creation:
# Copy your SENTRY_DSN: https://key@sentry.io/project

# Update backend configuration
cat > /AMR/backend/.env.production << 'EOF'
SENTRY_DSN=https://key@sentry.io/project
# ... other vars
EOF

# Restart backend
docker restart mmop-backend

# Test error tracking
curl http://localhost:4000/test-error
# Check Sentry dashboard → Should see error
```

### Step 4.2: CloudWatch Monitoring

```bash
# AWS Console → CloudWatch → Dashboards → Create dashboard

# Add metrics:
# - EC2 CPU utilization
# - EC2 Memory usage
# - RDS connections
# - RDS storage
# - RDS CPU utilization

# Create alarms:
# - CPU > 80% → Send SNS alert
# - Memory > 80% → Send SNS alert
# - RDS connections > 50 → Send SNS alert

# Create SNS topic for alerts
aws sns create-topic --name mmop-alerts
# Get ARN and subscribe your email
```

---

## 🔄 Phase 5: CI/CD Pipeline

### Step 5.1: GitHub Actions Workflow

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node
        uses: actions/setup-node@v3
        with:
          node-version: "18"

      - name: Install backend deps
        run: cd backend && npm ci

      - name: Install frontend deps
        run: cd frontend && npm ci

      - name: Run tests
        run: |
          cd backend && npm run test
          cd ../frontend && npm run test

      - name: TypeScript check
        run: |
          cd backend && npm run type-check
          cd ../frontend && npm run type-check

  build-and-deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Deploy to EC2
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ${{ secrets.EC2_USER }}
          key: ${{ secrets.EC2_SSH_KEY }}
          script: |
            cd ~/AMR
            git pull origin main
            cd backend && npm run build
            cd ../frontend && npm run build
            docker-compose up -d --build
            npm run prisma:migrate
```

### Step 5.2: Configure GitHub Secrets

```bash
# Go to GitHub → Settings → Secrets and variables → Actions
# Add these secrets:
# - EC2_HOST: Your EC2 public IP
# - EC2_USER: ubuntu
# - EC2_SSH_KEY: Your mmop.pem private key content
# - DB_PASSWORD: Your RDS password
```

---

## ✅ Verification Checklist

After deployment, verify everything is working:

```bash
# 1. Frontend loads
curl https://yourdomain.com
# Should return React app HTML

# 2. API responds
curl https://yourdomain.com/api/health
# Should return {"status": "healthy"}

# 3. Database connected
curl https://yourdomain.com/api/system/db-status
# Should return {"connected": true}

# 4. SSL certificate valid
curl -I https://yourdomain.com
# Should show: SSL certificate verify OK

# 5. No console errors
# Open browser → yourdomain.com → DevTools Console
# Should have no red errors

# 6. Sentry tracking
# Create test error via API
curl https://yourdomain.com/api/test-error
# Check Sentry dashboard → Should see error

# 7. CloudWatch metrics
# AWS Console → CloudWatch
# Should see EC2, RDS, and Redis metrics
```

---

## 🚨 Common Issues & Solutions

### Issue: Database Connection Timeout

```bash
# Solution 1: Check RDS security group
aws ec2 describe-security-groups --query 'SecurityGroups[*].[GroupName, GroupId]'

# Solution 2: Check RDS is accessible
psql postgresql://user:pass@endpoint:5432/mmop

# Solution 3: Verify environment variable
echo $DATABASE_URL
```

### Issue: Frontend shows "Cannot reach API"

```bash
# Solution 1: Check backend is running
docker ps | grep mmop-backend

# Solution 2: Check Nginx proxy config
curl http://localhost:4000/health
# Should work locally

# Solution 3: Check firewall allows port 4000
sudo ufw allow 4000
```

### Issue: SSL certificate error

```bash
# Solution: Renew certificate
sudo certbot renew --force-renewal

# Check certificate expiry
sudo certbot certificates
```

---

## 📈 Next Steps After Deployment

1. **Week 6**: Performance optimization
   - Enable caching headers
   - Optimize database queries
   - Set up CDN (CloudFront)

2. **Week 7**: Offline PWA
   - Service worker implementation
   - IndexedDB for offline storage
   - Background sync

3. **Week 8**: API Documentation
   - OpenAPI/Swagger
   - Interactive API explorer
   - SDK generation

---

## 💰 Cost Breakdown

| Service                    | Cost            |
| -------------------------- | --------------- |
| EC2 t3.medium              | $35/month       |
| RDS db.t3.micro            | $35/month       |
| ElastiCache cache.t3.micro | $20/month       |
| Route 53                   | $1/month        |
| Data transfer              | ~$10/month      |
| **Total**                  | **~$100/month** |

This is sustainable for a bootstrapped startup. Costs will scale with usage.

---

## 🎯 Success Criteria

- ✅ Website accessible at yourdomain.com
- ✅ HTTPS working with valid certificate
- ✅ Backend API responding
- ✅ Database connected and performing
- ✅ Redis cache working
- ✅ Error tracking (Sentry) working
- ✅ CloudWatch monitoring active
- ✅ CI/CD pipeline functional
- ✅ Automated backups enabled
- ✅ All tests passing

---

## 📞 Support Resources

- AWS Documentation: https://docs.aws.amazon.com/
- Sentry Docs: https://docs.sentry.io/
- Let's Encrypt: https://letsencrypt.org/docs/
- Nginx: https://nginx.org/en/docs/

---

**Ready to deploy? Let's get started!**

Next: Execute Phase 1 (AWS Infrastructure Setup) - should take ~1 hour
