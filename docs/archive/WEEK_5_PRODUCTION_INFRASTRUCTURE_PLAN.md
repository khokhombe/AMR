# 🚀 Week 5-6: Production Infrastructure - IMPLEMENTATION PLAN

**Status**: Ready to Execute  
**Timeline**: 2-3 weeks  
**Goal**: Deploy platform to AWS with CI/CD pipeline  
**Previous Phase**: Week 4 Multi-Tenancy Hardening (COMPLETE ✅)

---

## Objectives

### Primary (Must Have)

1. ✅ AWS Infrastructure (EC2, RDS, ElastiCache)
2. ✅ CI/CD Pipeline (GitHub Actions)
3. ✅ SSL Certificates + Domain Setup
4. ✅ Automated Backups
5. ✅ Monitoring (Sentry, CloudWatch)

### Secondary (Should Have)

- Environment-specific configurations (staging, production)
- Database migration automation
- Health checks and alerting
- Log aggregation
- Performance monitoring

### Optional (Nice to Have)

- Infrastructure as Code (Terraform)
- Load balancer configuration
- CDN setup (CloudFront)
- Auto-scaling policies
- Disaster recovery procedures

---

## Architecture Overview

```
┌─────────────────────────────────────────────────┐
│         GitHub Repository (Source)              │
├─────────────────────────────────────────────────┤
│ Push to main → GitHub Actions Trigger           │
├─────────────────────────────────────────────────┤
│ Build → Test → Deploy Pipeline                  │
├─────────────────────────────────────────────────┤
│  AWS EC2 Instance                               │
│  ├─ Node.js Backend (Port 4000)                │
│  ├─ React Frontend (Port 3000)                 │
│  └─ Docker Containers                          │
├─────────────────────────────────────────────────┤
│  AWS RDS (PostgreSQL)                           │
│  └─ Production Database                         │
├─────────────────────────────────────────────────┤
│  AWS ElastiCache (Redis)                        │
│  └─ Session Storage, Rate Limiting              │
├─────────────────────────────────────────────────┤
│  AWS Route 53 (DNS)                             │
│  └─ Domain Management                           │
├─────────────────────────────────────────────────┤
│  AWS Certificate Manager (SSL/TLS)              │
│  └─ HTTPS Encryption                            │
├─────────────────────────────────────────────────┤
│  CloudWatch + Sentry                            │
│  └─ Monitoring & Alerting                       │
└─────────────────────────────────────────────────┘
```

---

## Implementation Phases

### Phase 1: AWS Infrastructure Setup (Days 1-2)

#### 1.1 AWS Account & IAM

- [ ] Create AWS account (if not exists)
- [ ] Set up IAM user with programmatic access
- [ ] Configure AWS CLI locally
- [ ] Create security groups for database access

#### 1.2 RDS PostgreSQL Database

- [ ] Create RDS instance (PostgreSQL 15)
  - Multi-AZ enabled (high availability)
  - Automated backups (30-day retention)
  - Backup window: 3:00 AM UTC
  - Maintenance window: 4:00 AM UTC
- [ ] Configure security group for EC2 access
- [ ] Create database user (separate from root)
- [ ] Enable automatic backups
- [ ] Test connection from local machine

#### 1.3 ElastiCache Redis Cluster

- [ ] Create Redis cluster (6GB minimum)
  - Automatic failover enabled
  - Multi-AZ deployment
  - Regular backups every 6 hours
- [ ] Configure security group
- [ ] Create authentication token
- [ ] Test connection

#### 1.4 EC2 Instance

- [ ] Create EC2 instance (t3.medium minimum)
  - Ubuntu 22.04 LTS
  - 2 vCPU, 4GB RAM
  - 50GB EBS volume
  - Elastic IP address
- [ ] Configure security group (ports 80, 443, 22, 3000, 4000)
- [ ] Create key pair for SSH access
- [ ] Install Docker and Docker Compose

---

### Phase 2: Application Deployment (Days 3-4)

#### 2.1 Backend Deployment

- [ ] Clone repository to EC2
- [ ] Configure environment variables
  - DATABASE_URL (RDS connection string)
  - REDIS_URL (ElastiCache connection)
  - SENTRY_DSN (error tracking)
  - JWT_SECRET (secure token)
  - NODE_ENV=production
- [ ] Run database migrations (Prisma)
- [ ] Build Docker image for backend
- [ ] Start backend service (port 4000)
- [ ] Health check: `curl http://localhost:4000/health`

#### 2.2 Frontend Deployment

- [ ] Build React frontend (production optimized)
  - `npm run build` generates static files
  - Configure API endpoint to production backend
  - Environment: REACT_APP_API_URL=https://api.yourdomain.com
- [ ] Configure Nginx reverse proxy
  - Serve frontend static files (port 80/443)
  - Forward /api/\* to backend (port 4000)
  - Gzip compression enabled
  - Cache headers optimized
- [ ] SSL certificate setup (Let's Encrypt via certbot)

#### 2.3 Docker Compose on EC2

- [ ] Create docker-compose.yml for production
  - Backend service (Docker image)
  - Frontend service (Nginx)
  - Volume mounts for persistence
  - Network configuration
- [ ] Start all services: `docker-compose up -d`
- [ ] Verify services are running

---

### Phase 3: Monitoring & Alerting (Days 5-6)

#### 3.1 Sentry Setup

- [ ] Create Sentry project
- [ ] Configure Sentry DSN in backend
- [ ] Test error tracking
- [ ] Set up alerts for critical errors

#### 3.2 CloudWatch Monitoring

- [ ] Monitor EC2 metrics
  - CPU utilization
  - Memory usage
  - Network I/O
  - Disk space
- [ ] Monitor RDS metrics
  - Database connections
  - Query performance
  - Storage utilization
- [ ] Create CloudWatch dashboards
- [ ] Set up alarms for thresholds

#### 3.3 Health Checks

- [ ] API health endpoint: `GET /health`
- [ ] Database connectivity check
- [ ] Redis connectivity check
- [ ] Automated health monitoring

---

### Phase 4: CI/CD Pipeline (Days 7-8)

#### 4.1 GitHub Actions Workflow

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to AWS

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    # Run tests...

  build:
    needs: test
    runs-on: ubuntu-latest
    # Build Docker images...

  deploy:
    needs: build
    runs-on: ubuntu-latest
    # Deploy to AWS EC2...
```

#### 4.2 Pipeline Stages

1. **Trigger**: Push to main branch
2. **Build**: Compile code, run tests
3. **Test**: Unit tests, integration tests
4. **Docker**: Build and push images
5. **Deploy**: SSH to EC2, pull images, restart services
6. **Verify**: Health checks post-deployment

#### 4.3 Secrets Management

- [ ] Store AWS credentials in GitHub Secrets
- [ ] Store EC2 SSH key in GitHub Secrets
- [ ] Store database password in GitHub Secrets
- [ ] Store API keys in GitHub Secrets

---

### Phase 5: SSL & Domain Setup (Days 9-10)

#### 5.1 Domain Registration

- [ ] Purchase domain (yourdomain.com, api.yourdomain.com)
- [ ] Point DNS to AWS Route 53
- [ ] Create Route 53 hosted zone

#### 5.2 SSL Certificates

- [ ] Request SSL certificate from AWS Certificate Manager
  - Main domain: yourdomain.com
  - API subdomain: api.yourdomain.com
  - Wildcard: \*.yourdomain.com (optional)
- [ ] Validate DNS records
- [ ] Attach certificate to Nginx
- [ ] Redirect HTTP → HTTPS

#### 5.3 DNS Configuration

- [ ] Create A record: yourdomain.com → EC2 IP
- [ ] Create CNAME: api.yourdomain.com → yourdomain.com
- [ ] Configure health check endpoints
- [ ] Test DNS resolution

---

### Phase 6: Automated Backups & Disaster Recovery (Days 11-12)

#### 6.1 Database Backups

- [ ] RDS automatic backups (already enabled)
- [ ] Point-in-time recovery window: 35 days
- [ ] Manual backup script (daily snapshots)
- [ ] Backup storage in S3

#### 6.2 Application Data

- [ ] Backup uploaded files (logo, documents)
- [ ] Store in S3 with versioning enabled
- [ ] Retention policy: 90 days

#### 6.3 Disaster Recovery Plan

- [ ] Document recovery procedures
- [ ] Test database restore process
- [ ] Test EC2 instance replacement
- [ ] Document runbooks for common issues

---

## Configuration Templates

### Production Environment Variables

```bash
# Backend (.env.production)
NODE_ENV=production
DATABASE_URL=postgresql://user:password@prod-db.rds.amazonaws.com:5432/mmop
REDIS_URL=redis://user:password@prod-cache.amazonaws.com:6379
JWT_SECRET=<secure-random-string>
SENTRY_DSN=https://<key>@sentry.io/<project>
API_PORT=4000
LOG_LEVEL=info
CORS_ORIGIN=https://yourdomain.com
```

### GitHub Actions Secrets

```
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
EC2_HOST (IP address)
EC2_SSH_KEY (private key)
EC2_USER (ubuntu)
DB_PASSWORD
REDIS_PASSWORD
SENTRY_DSN
```

### Docker Compose Production

```yaml
version: "3.8"

services:
  backend:
    image: mmop-backend:latest
    ports:
      - "4000:4000"
    environment:
      DATABASE_URL: ${DATABASE_URL}
      REDIS_URL: ${REDIS_URL}
    depends_on:
      - postgres
    restart: always

  frontend:
    image: mmop-frontend:latest
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - backend
    restart: always

  postgres:
    image: postgres:15
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      POSTGRES_DB: mmop
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}

volumes:
  postgres_data:
```

---

## Testing Checklist

### Pre-Deployment

- [ ] All TypeScript code compiles
- [ ] All tests pass locally
- [ ] Environment variables configured
- [ ] Database migrations tested
- [ ] Docker images build successfully

### Post-Deployment

- [ ] Frontend loads at yourdomain.com
- [ ] API responds at api.yourdomain.com
- [ ] SSL certificate valid (HTTPS works)
- [ ] Database connected and queries work
- [ ] Redis connected and caching works
- [ ] Error tracking (Sentry) working
- [ ] CloudWatch metrics visible
- [ ] Health check endpoint responding

### Production Verification

- [ ] Login functionality works
- [ ] Create payment batch works
- [ ] Upload CSV works
- [ ] Process payments works
- [ ] Reconciliation works
- [ ] Reports generate correctly
- [ ] Audit logs recorded
- [ ] No TypeScript errors in console

---

## Rollback Plan

If deployment fails:

1. **Immediate Rollback**
   - Stop new deployment
   - Restart previous Docker images
   - Verify services are running
   - Check health endpoints

2. **Database Rollback**
   - Restore from RDS backup
   - Test data integrity
   - Verify migrations applied

3. **Communication**
   - Notify stakeholders
   - Document what failed
   - Post-mortem analysis

---

## Post-Deployment Tasks

### Monitoring & Maintenance

- [ ] Set up monitoring dashboard
- [ ] Configure alerting rules
- [ ] Enable auto-scaling (future)
- [ ] Schedule regular backups
- [ ] Plan maintenance windows

### Documentation

- [ ] Document deployment process
- [ ] Create troubleshooting guide
- [ ] Document SSH access procedures
- [ ] Create disaster recovery runbook

### Security Hardening

- [ ] Enable VPC security groups
- [ ] Restrict RDS access
- [ ] Restrict Redis access
- [ ] Enable CloudTrail logging
- [ ] Review IAM permissions

---

## Cost Estimation (Monthly)

| Service           | Size           | Cost            |
| ----------------- | -------------- | --------------- |
| EC2 Instance      | t3.medium      | $35             |
| RDS PostgreSQL    | db.t3.micro    | $35             |
| ElastiCache Redis | cache.t3.micro | $20             |
| Route 53          | Hosted zone    | $1              |
| Data Transfer     | 100GB/month    | $10             |
| SSL Certificate   | AWS ACM        | Free            |
| **TOTAL**         |                | **~$100/month** |

---

## Success Criteria

✅ Application deployed to AWS  
✅ HTTPS working with valid certificate  
✅ Database connected and performing well  
✅ CI/CD pipeline working  
✅ Health checks passing  
✅ Monitoring and alerting in place  
✅ All tests passing  
✅ No errors in Sentry  
✅ Documented and ready for customers

---

## Timeline Summary

- **Days 1-2**: AWS Infrastructure
- **Days 3-4**: Application Deployment
- **Days 5-6**: Monitoring & Alerting
- **Days 7-8**: CI/CD Pipeline
- **Days 9-10**: SSL & Domain Setup
- **Days 11-12**: Backups & DR
- **Days 13-14**: Final testing & documentation

**Total**: 2 weeks (14 days)

---

**Ready to begin Week 5-6 infrastructure setup?**

Next step: Create AWS account or use existing account and start EC2 instance setup.
