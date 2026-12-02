# 🎯 Week 5 Quick Start - 60-Minute Express Setup

**For teams that want to deploy quickly without all the details**

---

## Prerequisites

- AWS Account
- Domain name (optional for MVP)
- SSH key pair
- Git repository access

---

## 🚀 60-Minute Express Setup

### Minute 0-5: AWS Account Setup

```bash
# Assuming you have AWS account already

# Create IAM user
aws configure
# Enter: Access Key, Secret Key, Region: us-east-1
```

### Minute 5-15: Create Database

```bash
# AWS Console → RDS → Create Database
# Quick setup:
# - PostgreSQL 15
# - db.t3.micro
# - Save endpoint and password
```

### Minute 15-22: Create Redis

```bash
# AWS Console → ElastiCache → Create cluster
# - Redis engine
# - cache.t3.micro
# - Save endpoint
```

### Minute 22-35: Launch EC2

```bash
# AWS Console → EC2 → Launch Instance
# - Ubuntu 22.04 LTS
# - t3.medium
# - Create key pair (save locally)

# Once running:
ssh -i key.pem ubuntu@<ip>

# Quick setup:
sudo apt update && apt upgrade -y
sudo apt install docker.io docker-compose git -y
```

### Minute 35-50: Deploy Application

```bash
# On EC2 instance:
git clone <your-repo>
cd AMR

# Create env file
cat > .env.production << 'EOF'
DATABASE_URL=postgresql://user:password@rds-endpoint:5432/mmop
REDIS_URL=redis://redis-endpoint:6379
JWT_SECRET=$(openssl rand -base64 32)
NODE_ENV=production
EOF

# Run migrations and start
cd backend
npm run prisma:migrate
docker build -t backend .
docker run -d -p 4000:4000 backend

cd ../frontend
npm run build
sudo apt install nginx -y
# Copy build to /var/www/html
```

### Minute 50-60: Test

```bash
# Test endpoints
curl http://localhost:4000/health
curl http://localhost

# Done! 🎉
```

---

## What You Have After 60 Minutes

✅ PostgreSQL database (AWS RDS)  
✅ Redis cache (AWS ElastiCache)  
✅ Node.js backend running  
✅ React frontend served via Nginx  
✅ Application accessible via IP address

## Next Steps (Optional, but recommended)

- [ ] Add SSL certificate (Let's Encrypt)
- [ ] Register domain name
- [ ] Set up monitoring (Sentry, CloudWatch)
- [ ] Configure CI/CD (GitHub Actions)

---

## Cost After 60 Minutes

- **$50-100/month** for AWS infrastructure

---

**Ready to deploy?**

If yes, start here: `WEEK_5_KICKOFF.md` → Phase 1 Section

If you need help, ask in terminal or review the full guide.
