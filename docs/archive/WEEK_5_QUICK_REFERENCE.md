# 🎯 Week 5 Quick Reference Card

**Print this or keep it open while deploying**

---

## 🚀 Three Paths Summary

| Decision       | Path A (Express) | Path B (Production) | Path C (Enterprise) |
| -------------- | ---------------- | ------------------- | ------------------- |
| **Time**       | 60 min           | 6 hours             | 2-3 weeks           |
| **Cost**       | $100/mo          | $100/mo             | $500+/mo            |
| **SSL**        | ❌ No            | ✅ Yes              | ✅ Yes              |
| **Domain**     | ❌ IP only       | ✅ Yes              | ✅ Yes              |
| **Monitoring** | ❌ No            | ✅ Yes              | ✅ Yes              |
| **CI/CD**      | ❌ No            | ✅ Yes              | ✅ Yes              |
| **Backups**    | ❌ Manual        | ✅ Auto             | ✅ Auto             |
| **Best For**   | MVP demo         | First launch        | Enterprise          |
| **Recommend**  | If <2 hrs        | ✅ Most users       | If advanced         |

---

## 📚 Which Document to Read?

```
"I'm unsure about my path"
→ Read: WEEK_5_DECISION_TREE.md

"I need to go live in 1 hour"
→ Read: WEEK_5_EXPRESS_SETUP.md

"I want professional setup"
→ Read: WEEK_5_KICKOFF.md

"I need everything"
→ Read: WEEKS_1_5_TIMELINE.md

"What's included in Week 5?"
→ Read: WEEK_5_README.md
```

---

## ⏱️ Time Estimates

### Path A: Express Setup

```
AWS Setup:     10 min
RDS Database:  15 min
Redis Cache:   10 min
EC2 Launch:    20 min
Deploy Backend: 10 min
Deploy Frontend: 10 min
Testing:       5 min
─────────────────────
Total:         60 min (1 hour)
```

### Path B: Production Setup

```
All of Path A:        60 min
SSL Certificate:      30 min
Domain Configuration: 30 min
Sentry Setup:        20 min
CloudWatch Setup:    30 min
CI/CD Pipeline:      90 min
Testing:             30 min
Documentation:       30 min
─────────────────────
Total:              360 min (6 hours)
```

---

## 💰 Cost Breakdown

**One-Time Costs:**

- AWS Account: $0 (free)
- Domain: $10-15 (optional, yearly)
- SSL: $0 (Let's Encrypt free)

**Monthly Recurring:**

```
EC2 t3.medium:      $35/mo
RDS PostgreSQL:     $35/mo
ElastiCache Redis:  $20/mo
Route 53:            $1/mo
Data transfer:      ~$10/mo
─────────────────
Total:             $100/mo
```

---

## ✅ Critical Checklist

Before you start:

- [ ] AWS account created
- [ ] SSH key pair saved
- [ ] Time blocked (1-6 hours)
- [ ] Internet connection stable
- [ ] Code committed to git
- [ ] Backup created

After deployment:

- [ ] Website loads in browser
- [ ] API responds to requests
- [ ] Database connected
- [ ] SSL certificate valid
- [ ] Monitoring working
- [ ] Backups enabled
- [ ] CI/CD tested

---

## 🎯 AWS Credentials You'll Need

**For AWS Console:**

- Email address
- Password
- MFA (optional but recommended)

**For AWS CLI:**

- Access Key ID
- Secret Access Key
- Default region: us-east-1

**After Setup, Save:**

- RDS Endpoint: `xxxx.rds.amazonaws.com`
- RDS Password: `[saved securely]`
- Redis Endpoint: `xxxx.cache.amazonaws.com`
- EC2 Public IP: `xxx.xxx.xxx.xxx`
- Domain Name: `yourdomain.com`
- SSL Certificate: Let's Encrypt

---

## 🚨 Common Issues & Quick Fixes

| Issue                    | Solution                   | Time   |
| ------------------------ | -------------------------- | ------ |
| Can't connect to RDS     | Check security groups      | 5 min  |
| Backend won't start      | Check .env variables       | 5 min  |
| Frontend shows API error | Check CORS_ORIGIN          | 5 min  |
| SSL certificate error    | Renew with certbot         | 10 min |
| CI/CD not deploying      | Check GitHub secrets       | 10 min |
| High AWS costs           | Check t3.medium is running | 5 min  |

---

## 📞 Getting Help

**If you get stuck:**

1. Check the **Troubleshooting Section** in WEEK_5_KICKOFF.md
2. Check **AWS CloudWatch Logs** for error details
3. Check **EC2 System Logs** in AWS Console
4. Review the **Architecture Diagram** in WEEKS_1_5_TIMELINE.md
5. Search **AWS documentation**

---

## 🎯 Success Signs

```
✅ Website loads: curl https://yourdomain.com
✅ API responds: curl https://yourdomain.com/api/health
✅ Database works: Shows "connected: true"
✅ SSL valid: Browser shows green lock icon
✅ Monitoring works: Sentry dashboard shows your app
✅ Metrics visible: CloudWatch shows CPU/Memory
✅ Backups enabled: RDS console shows backup status
✅ CI/CD works: GitHub → Deployment → Site updates
```

---

## 🚀 Deployment Flow

```
1. Create AWS Infrastructure
   └─ RDS (database)
   └─ Redis (cache)
   └─ EC2 (server)

2. Deploy Applications
   └─ Backend (Node.js)
   └─ Frontend (React)

3. Configure HTTPS
   └─ Get SSL certificate
   └─ Configure Nginx

4. Set Up Domain
   └─ Point DNS records
   └─ Test resolution

5. Enable Monitoring
   └─ Sentry (errors)
   └─ CloudWatch (metrics)

6. Configure CI/CD
   └─ GitHub Actions workflow
   └─ Configure secrets
   └─ Test deployment

7. Test Everything
   └─ Run verification checklist
   └─ Test all features

8. Go Live!
   └─ Announce to users
   └─ Monitor closely
```

---

## 💻 Key Commands

**AWS CLI:**

```bash
# Configure AWS
aws configure

# List EC2 instances
aws ec2 describe-instances

# List RDS databases
aws rds describe-db-instances

# Create security group
aws ec2 create-security-group --group-name mmop-sg --description "MMOP"
```

**SSH into EC2:**

```bash
ssh -i key.pem ubuntu@<public-ip>

# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
sudo apt install docker.io docker-compose -y

# Clone repo
git clone <repo-url>
cd AMR
```

**Deploy Backend:**

```bash
cd backend
npm install
npm run build
docker build -t backend .
docker run -d -p 4000:4000 backend
```

**Deploy Frontend:**

```bash
cd frontend
npm install
npm run build
# Copy build/ to /var/www/html
```

**Check Services:**

```bash
# Check backend health
curl http://localhost:4000/health

# Check frontend
curl http://localhost

# Check processes
docker ps
ps aux | grep node
```

---

## 📊 Monitoring Dashboard Setup

**Sentry:**

- Go to: https://sentry.io
- Create project for Node.js
- Get SENTRY_DSN
- Add to .env: `SENTRY_DSN=xxx`

**CloudWatch:**

- AWS Console → CloudWatch
- Create dashboard
- Add metrics: CPU, Memory, RDS, Redis
- Set alarms for high usage

**Health Checks:**

- Backend: `GET /health` → `{"status": "healthy"}`
- Frontend: Website loads without errors
- Database: Can query data
- Redis: Cache working

---

## 🔄 CI/CD Pipeline Quick Setup

**Create `.github/workflows/deploy.yml`:**

```yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to EC2
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ubuntu
          key: ${{ secrets.EC2_SSH_KEY }}
          script: cd ~/AMR && git pull && npm run deploy
```

**GitHub Secrets:**

- `EC2_HOST`: Your EC2 public IP
- `EC2_SSH_KEY`: Private key content

---

## 🎉 After Going Live

**Week 6:**

- [ ] Performance optimization
- [ ] Load testing
- [ ] Additional monitoring
- [ ] Advanced features

**Week 7:**

- [ ] Mobile app deployment
- [ ] API documentation
- [ ] Customer onboarding

**Week 8:**

- [ ] Additional providers
- [ ] Advanced analytics
- [ ] White-label expansion

---

## 📋 Deployment Checklist

### Pre-Deployment

- [ ] All code committed
- [ ] Tests passing
- [ ] TypeScript compiling
- [ ] Environment documented
- [ ] AWS account ready
- [ ] Domain registered (if using)

### Phase 1: Infrastructure

- [ ] RDS created
- [ ] Redis created
- [ ] EC2 launched
- [ ] Security groups configured
- [ ] Elastic IP assigned

### Phase 2: Application

- [ ] Backend deployed
- [ ] Frontend deployed
- [ ] Environment variables set
- [ ] Migrations run
- [ ] Health checks passing

### Phase 3: HTTPS

- [ ] SSL certificate obtained
- [ ] Nginx configured
- [ ] Domain configured
- [ ] HTTPS working

### Phase 4: Monitoring

- [ ] Sentry configured
- [ ] CloudWatch metrics visible
- [ ] Alarms set
- [ ] Health checks configured

### Phase 5: CI/CD

- [ ] GitHub Actions workflow created
- [ ] Secrets configured
- [ ] First deployment tested
- [ ] Auto-deploy working

### Phase 6: Backups

- [ ] RDS backups enabled
- [ ] Backup retention set
- [ ] Restore tested
- [ ] Runbook created

### Final

- [ ] All verification tests pass
- [ ] Documentation complete
- [ ] Team trained
- [ ] Support setup
- [ ] Go live! 🎉

---

## 🏁 Week 5 Success Criteria

You're done when:

```
✅ Platform accessible at yourdomain.com
✅ HTTPS working (green lock icon)
✅ API responding to requests
✅ Database connected and backing up
✅ Errors tracked in Sentry
✅ Metrics visible in CloudWatch
✅ CI/CD pipeline working
✅ All features tested
✅ Documentation complete
✅ Team trained
```

---

## 📖 Documentation Map

```
START HERE:
├─ WEEK_5_README.md (overview)
├─ WEEK_5_DECISION_TREE.md (choose path)
│
Choose your path:
├─ WEEK_5_EXPRESS_SETUP.md (60 min)
│  └─ Quick deployment, IP-based
│
├─ WEEK_5_KICKOFF.md (6 hours)
│  └─ Full production setup
│
└─ WEEKS_1_5_TIMELINE.md (reference)
   └─ Progress overview

Supporting docs:
├─ ARCHITECTURE_REPORT_COHESION.md
├─ DESIGN_SYSTEM_UNIFIED.md
└─ DEVELOPER_GUIDE_V2.md
```

---

**Ready? Pick a path and execute! 🚀**

Estimated time from start to live: **1-6 hours**  
Estimated monthly cost: **$100**  
Estimated value to your business: **∞**

Let's go! 🎉
