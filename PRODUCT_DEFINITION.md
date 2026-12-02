# 📋 AMR Platform - Product Definition Document

**Last Updated:** July 21, 2026  
**Version:** 1.0.0  
**Project Name:** Mobile Money Reconciliation Platform (AMR)

---

## 🎯 Executive Summary

**AMR** is a comprehensive **Mobile Money Operations Platform** designed to solve a critical pain point for NGOs, social enterprises, and businesses across Africa: automating bulk payment disbursements and reconciliation.

### The Problem
Organizations in Malawi and across Africa currently:
- Manually track hundreds of payment transactions in Excel
- Spend 20-40 hours per week on reconciliation
- Struggle with incomplete data from multiple mobile money providers
- Lack audit trails for compliance/reporting
- Have no automated way to match payments against provider statements

### The Solution
AMR automates the entire payment-to-reconciliation workflow:
1. **Batch Processing** - Upload CSV, validate, process bulk payments
2. **Multi-Provider Support** - Seamlessly work with Airtel Money, M-Pesa, TNM Mpamba, MTN Mobile Money
3. **Automated Reconciliation** - Match payments against provider statements automatically
4. **Compliance Ready** - Complete audit trails, immutable logs, SOC 2-ready
5. **Low-Bandwidth Optimized** - Offline-capable PWA for Malawi's connectivity reality
6. **SMS Fallback** - Works even when APIs are unavailable

### Market Opportunity
✅ **NO direct competitors** - Only solutions for receiving payments exist  
✅ **Proven demand** - NGOs actively seeking this solution  
✅ **Willingness to pay** - $200-2000/month per organization  
✅ **Scalable** - From 1 NGO in Malawi to 1000+ across Africa

---

## 📊 Product Vision

### 5-Year Vision
**Become the operating system for mobile money operations across Africa**

- **Year 1:** Establish dominance in Malawi with 10-20 pilot customers
- **Year 2:** Expand to East Africa (Kenya, Tanzania, Uganda)
- **Year 3:** Add West Africa (Ghana, Nigeria, Senegal)
- **Year 4:** Enterprise features (AI routing, advanced analytics, white-label)
- **Year 5:** Become the de facto standard platform across the continent

### Core Values
1. **Reliability** - 99.9% uptime, even with bad internet
2. **Transparency** - Complete audit trails, no hidden fees
3. **Efficiency** - Save organizations 20+ hours per week
4. **Security** - Enterprise-grade encryption, compliance-ready
5. **Affordability** - Tiered pricing from startups to enterprises

---

## 🏗️ Current Architecture

### Technology Stack

**Backend**
```
Node.js 20+ | Express | TypeScript
PostgreSQL | Prisma ORM
Authentication: JWT + bcrypt
Error Tracking: Sentry
```

**Frontend**
```
React 18+ | TypeScript
Vite (build tool)
Tailwind CSS | Lucide Icons
State Management: Zustand
UI Components: Custom + shadcn-inspired
```

**Infrastructure**
```
Docker & docker-compose (development)
AWS (target production)
CI/CD: GitHub Actions
Monitoring: Sentry, CloudWatch
```

### System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React)                         │
│  Dashboard | Batches | Payments | Reconciliation | Analytics   │
└────────────────────────┬────────────────────────────────────────┘
                         │ API (REST)
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│                   API GATEWAY / ROUTER                          │
│        Rate Limiting | Authentication | Request Logging         │
└────────────────────────┬────────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        ↓                ↓                ↓
   ┌─────────┐    ┌──────────────┐   ┌─────────────┐
   │  Auth   │    │  Payment &   │   │ Reconciliation
   │ Service │    │  Batch Svc   │   │  & Analytics
   └─────────┘    └──────────────┘   └─────────────┘
        │                ↓                ↓
        └────────────────┴────────────────┘
                         │
        ┌────────────────┼────────────────┐
        ↓                ↓                ↓
   ┌──────────┐    ┌──────────┐    ┌──────────────┐
   │ PostgreSQL│  │  Redis   │    │ Sentry (APM) │
   │ (OLTP)   │    │ (Cache)  │    │ (Monitoring) │
   └──────────┘    └──────────┘    └──────────────┘
```

### Multi-Tenancy Model

```
┌─────────────────────────────────────────────────┐
│            AMR PLATFORM (Single Instance)       │
├─────────────────────────────────────────────────┤
│  Organization 1 (NGO A)                         │
│  ├─ Users: 5                                    │
│  ├─ Batches: 150                                │
│  ├─ Payments: 8,500                             │
│  └─ Data is isolated at database level          │
├─────────────────────────────────────────────────┤
│  Organization 2 (NGO B)                         │
│  ├─ Users: 12                                   │
│  ├─ Batches: 320                                │
│  ├─ Payments: 24,000                            │
│  └─ Zero visibility into Org 1's data           │
├─────────────────────────────────────────────────┤
│  Organization 3 (Company C)                     │
│  ├─ Users: 3                                    │
│  ├─ Custom branding, API keys                   │
│  └─ White-label capable                         │
└─────────────────────────────────────────────────┘
```

---

## 📋 Core Features (v1.0)

### 1. Authentication & User Management

| Feature | Description | Status |
|---------|-------------|--------|
| Email/Password Login | Standard auth with JWT tokens | ✅ Complete |
| Role-Based Access Control | Admin, Finance Manager, Operator, Viewer | ✅ Complete |
| Multi-Tenancy | Complete data isolation per organization | ✅ Complete |
| Password Reset | Secure reset via email | ✅ Complete |
| Session Management | JWT with 24h expiry, refresh tokens | ✅ Complete |
| Audit Logs | All user actions logged | ✅ Complete |

**Upcoming:**
- Multi-factor authentication (TOTP, SMS)
- SSO integration (Google, Microsoft)
- Device fingerprinting

### 2. Payment Batch Management

| Feature | Description | Status |
|---------|-------------|--------|
| CSV Upload | Drag-drop file upload with validation | ✅ Complete |
| Batch Creation | Create batches with multiple payments | ✅ Complete |
| Validation | Phone number, amount, recipient validation | ✅ Complete |
| Status Tracking | Draft → Pending → Processing → Completed | ✅ Complete |
| Approval Workflow | Maker-checker approval process | ✅ Complete |
| Scheduling | Schedule batches for future processing | ✅ Complete |
| Bulk Operations | Approve/reject/process multiple batches | ⏳ In Progress |

**Upcoming:**
- Template batches (reusable batch templates)
- Smart recipient suggestions (based on history)
- Auto-categorization (salary, benefits, loans, etc.)

### 3. Payment Processing

| Feature | Description | Status |
|---------|-------------|--------|
| Multi-Provider Support | Airtel, M-Pesa, MTN, Orange Money | ✅ Complete |
| Provider Abstraction | Unified API for all providers | ✅ Complete |
| Real-time Status | Track payment status from initiation to completion | ✅ Complete |
| Retry Logic | Automatic retry on transient failures | ✅ Complete |
| SMS Fallback | SMS-based payment when APIs unavailable | ⏳ In Progress |
| Batch Processing | Process 100-10,000 payments in single batch | ✅ Complete |

**Upcoming:**
- Intelligent provider routing (ML-based)
- Payment scheduling (spread payments over time)
- Partial payment support (split large amounts)

### 4. Reconciliation Engine

| Feature | Description | Status |
|---------|-------------|--------|
| Manual Matching | Manually match payments to statements | ✅ Complete |
| Automated Matching | Auto-match by reference/amount/date | ⏳ In Progress |
| Exception Detection | Flag unmatched/duplicate transactions | ⏳ In Progress |
| Reconciliation Reports | Generate reconciliation summaries | ✅ Complete |
| Variance Analysis | Identify discrepancies | ⏳ In Progress |
| Multi-Source Reconciliation | Match against multiple providers/banks | 🔄 Planned |

**Upcoming:**
- AI-powered fuzzy matching (handle typos, partial matches)
- Predictive reconciliation (forecast unmatched transactions)
- Automated dispute resolution

### 5. Analytics & Reporting

| Feature | Description | Status |
|---------|-------------|--------|
| Transaction Dashboard | Real-time metrics and KPIs | ✅ Complete |
| Custom Reports | Generate ad-hoc reports (Excel, PDF) | ✅ Complete |
| Batch Reporting | Summary stats per batch | ✅ Complete |
| Trend Analysis | Historical performance trends | ⏳ In Progress |
| Provider Comparison | Performance metrics by provider | ⏳ In Progress |
| Audit Reports | Compliance-ready audit trails | ✅ Complete |

**Upcoming:**
- Predictive analytics (forecast payment volumes)
- Anomaly detection (identify unusual patterns)
- BI tool integration (PowerBI, Tableau connectors)

### 6. Compliance & Security

| Feature | Description | Status |
|---------|-------------|--------|
| Immutable Audit Logs | Complete record of all actions | ✅ Complete |
| Data Encryption | Field-level encryption for sensitive data | ⏳ In Progress |
| Access Control | Row-level security, permission-based access | ✅ Complete |
| Session Monitoring | Track user sessions and logins | ✅ Complete |
| GDPR Compliance | Right to be forgotten, data exports | 🔄 Planned |
| SOC 2 Readiness | Audit trails, encryption, access control | 🔄 Planned |

---

## 💰 Pricing Model

### Tier Structure

| Feature | Starter | Professional | Enterprise |
|---------|---------|--------------|------------|
| **Price** | $99/mo | $299/mo | Custom |
| **Users** | 2 | 10 | Unlimited |
| **Monthly Transactions** | 1,000 | 50,000 | Unlimited |
| **Batch Size** | 100 | 5,000 | Unlimited |
| **Providers** | 2 | All | All |
| **API Access** | ❌ | ✅ | ✅ |
| **Custom Integrations** | ❌ | ✅ | ✅ |
| **White-Label** | ❌ | ❌ | ✅ |
| **SLA Guarantee** | ❌ | 99% | 99.9% |
| **Support** | Email | Priority | Dedicated |

### Revenue Model

1. **SaaS Subscription** - Monthly recurring per organization
2. **Usage-Based Add-ons** - Extra transactions beyond plan
3. **Premium Features** - Advanced analytics, AI routing, white-label
4. **API Premium** - Higher rate limits for developers
5. **Professional Services** - Custom integrations, data migration

### Financial Projections (Year 1)

```
Month 1-3:  5 pilot customers @ $200/avg = $1,000/month
Month 4-6:  15 customers @ $250/avg = $3,750/month
Month 7-9:  30 customers @ $300/avg = $9,000/month
Month 10-12: 50 customers @ $350/avg = $17,500/month

Year 1 Revenue: ~$50,000
Year 1 Target: 50 paying customers
```

---

## 🗺️ 18-Month Roadmap

### Phase 1: Foundation (Months 1-3)

**Goals:** Production-ready platform, 5 pilot customers, $1K/month ARR

| Week | Feature | Priority | Status |
|------|---------|----------|--------|
| 1-2 | SMS Fallback System | ⭐⭐⭐ | 🔄 In Progress |
| 3 | Feature Flag System | ⭐⭐⭐ | 🔄 In Progress |
| 4 | Multi-Tenancy Hardening | ⭐⭐⭐ | ✅ Complete |
| 5-6 | Production Infrastructure | ⭐⭐⭐ | 🔄 In Progress |
| 7-8 | Offline PWA Support | ⭐⭐ | 🔄 In Progress |
| 9 | API Documentation | ⭐⭐ | 🔄 In Progress |
| 10-11 | Security Hardening | ⭐⭐⭐ | 🔄 In Progress |

### Phase 2: Market Entry (Months 4-6)

**Goals:** 15 pilot customers, $5K/month ARR, first enterprise customer

| Feature | Priority | Details |
|---------|----------|---------|
| Intelligent Payment Routing | ⭐⭐ | ML-based provider selection |
| Advanced Reconciliation | ⭐⭐ | Fuzzy matching, variance analysis |
| Whitelabel Basics | ⭐⭐ | Custom branding, domain support |
| SMS Gateway Integration | ⭐⭐ | Full Africa's Talking integration |
| Custom Reports Builder | ⭐ | Drag-drop report designer |

### Phase 3: Scale (Months 7-12)

**Goals:** 30+ customers, $10K+/month ARR, Series A preparation

| Feature | Priority | Details |
|---------|----------|---------|
| Predictive Analytics | ⭐⭐ | Forecast payment volumes, costs |
| Advanced API Platform | ⭐⭐ | SDK for developers, webhooks |
| Mobile App | ⭐⭐ | React Native iOS/Android |
| Multi-Currency Support | ⭐⭐ | USD, ZMW, TZS, KES, UGX |
| GDPR Compliance Module | ⭐ | Data subject requests |
| Enterprise White-Label | ⭐⭐ | Full customization, self-hosted option |

### Phase 4: Expansion (Months 13-18)

**Goals:** 50+ customers, $20K+/month ARR, Regional expansion (East Africa)

| Feature | Priority | Details |
|---------|----------|---------|
| AI Chatbot | ⭐ | Natural language queries |
| Compliance Reporting | ⭐⭐ | SOC 2, ISO 27001 reports |
| Account Consolidation | ⭐ | Combine multiple organizations |
| Payment Scheduling | ⭐⭐ | Schedule payments over time |
| Regional Deployment | ⭐⭐⭐ | Deploy in Kenya, Tanzania, Uganda |

---

## 👥 Target Customers

### Primary Market: NGOs & Humanitarian Organizations

**Profile:**
- Processing 500-5,000 payments/month
- Staff spending 20-40 hours/week on reconciliation
- Annual budget: $100K-$500K
- Located in Malawi, Zambia, East Africa

**Pain Points:**
- Manual Excel reconciliation is error-prone
- No visibility into payment status
- Compliance reporting is time-consuming
- Multiple provider accounts = reconciliation nightmare

**Willingness to Pay:**
- Small NGO: $99-$199/month
- Mid-size NGO: $299-$599/month
- Large organization: $999+/month

### Secondary Market: Financial Inclusion Organizations

**Profile:**
- Mobile money distribution platforms
- Cooperative unions, SACCO organizations
- Microfinance institutions
- Social enterprises

### Tertiary Market: Government & Public Sector

**Profile:**
- Government disbursement programs
- Public sector salary payments
- Social protection schemes

---

## 🎯 Success Metrics (KPIs)

### Business Metrics

| Metric | Month 3 | Month 6 | Month 12 |
|--------|---------|---------|----------|
| Paying Customers | 5 | 15 | 50 |
| Monthly Recurring Revenue (MRR) | $1,000 | $5,000 | $20,000 |
| Annual Recurring Revenue (ARR) | $12,000 | $60,000 | $240,000 |
| Customer Acquisition Cost (CAC) | $500 | $300 | $200 |
| Lifetime Value (LTV) | $3,000 | $5,000 | $8,000 |
| Churn Rate | <5% | <3% | <2% |

### Product Metrics

| Metric | Target |
|--------|--------|
| Platform Uptime | 99.5% |
| API Response Time (p95) | <500ms |
| Payment Processing Success Rate | >98% |
| Reconciliation Automation Rate | >95% |
| Time to Reconcile (automated) | <2 minutes |
| User Session Duration | 45+ minutes |

### Engagement Metrics

| Metric | Target |
|--------|--------|
| Daily Active Users | 60% of users |
| Features Used per User | 80% of features |
| Batch Processing Frequency | 2-3x per week |
| API Integration Rate | 25% of enterprise customers |

---

## 🏢 Organization Structure

### Team (Current)

- **1x Founder/Lead Engineer** (You)
  - Architecture decisions
  - Full-stack development
  - Product strategy

### Team (6 Months)

- **1x Founder** - Product, Strategy, Sales
- **1x Senior Backend Engineer** - API platform, integrations
- **1x Frontend Engineer** - UI/UX, user experience
- **1x DevOps Engineer** - Infrastructure, deployment
- **1x Customer Success Manager** - Onboarding, support

### Team (12 Months)

- Above + Sales Manager
- Above + Product Manager
- Above + QA/Testing Engineer

---

## 📈 Go-To-Market Strategy

### Phase 1: Pilot Launch (Month 1-3)

**Target:** 5 pilot organizations, proof of concept

1. **Direct Outreach**
   - Contact 20-30 NGOs in Malawi
   - Free/discounted pilot programs
   - Case study partnerships

2. **Product Demonstrations**
   - Product-led growth
   - Live demos of key features
   - ROI calculator

3. **Success Enablement**
   - Dedicated onboarding
   - Custom integrations (SMS gateway setup)
   - Weekly check-ins

### Phase 2: Early Adopter Launch (Month 4-6)

**Target:** 15 customers, establish product-market fit

1. **Content Marketing**
   - Blog: "5 Ways Mobile Money Reconciliation is Costing You Hours"
   - Case studies: Pilot customer success stories
   - Webinars: "Automating Reconciliation for NGOs"

2. **Community Building**
   - Facebook groups for NGO operators
   - LinkedIn thought leadership
   - Industry conference sponsorships

3. **Partnership Strategy**
   - Partner with NGO networks (CONGOMA, NANGO)
   - Integration partnerships (HRIS systems, accounting platforms)
   - Mobile money provider relationships

### Phase 3: Scale Launch (Month 7-12)

**Target:** 30+ customers, regional expansion

1. **Regional Expansion**
   - Establish presence in Kenya, Tanzania
   - Localized marketing (Swahili content)
   - Regional partnership development

2. **Enterprise Sales**
   - Sales team for large organizations
   - Custom solutions and integrations
   - White-label offerings

---

## 🔐 Security & Compliance

### Data Protection

- **Encryption at Rest:** AES-256 for sensitive fields
- **Encryption in Transit:** TLS 1.3 for all traffic
- **Key Management:** AWS KMS for encryption keys
- **Field-Level Encryption:** Phone numbers, bank accounts

### Access Control

- **Authentication:** JWT tokens with 24h expiry
- **Authorization:** Role-based access control (RBAC)
- **Audit Logs:** Immutable logs of all actions
- **Session Management:** Automatic logout after inactivity

### Compliance Roadmap

- **Month 3:** SOC 2 audit readiness
- **Month 6:** GDPR compliance (EU expansion ready)
- **Month 9:** ISO 27001 certification
- **Month 12:** SOC 2 Type II certification

---

## 🎨 Design & User Experience

### Core Design Principles

1. **Simplicity First** - Minimize clicks, clear workflows
2. **Mobile-First** - Responsive design for all devices
3. **Accessibility** - WCAG 2.1 AA compliance
4. **Visual Hierarchy** - Clear information priorities
5. **Consistency** - Unified design system across platform

### Design System

- **Primary Color:** Teal/Cyan (professional, trustworthy)
- **Typography:** Clear sans-serif (Inter, or system fonts)
- **Components:** Reusable UI library
- **Icons:** Lucide icons (60+ icons for common actions)
- **Spacing:** 4px grid system for consistency

### Key User Flows

1. **Batch Processing Flow**
   ```
   Upload CSV → Validate → Preview → Approve → Process → Track
   ```

2. **Reconciliation Flow**
   ```
   Import Statement → Auto-match → Review Exceptions → Confirm
   ```

3. **Reporting Flow**
   ```
   Select Date Range → Choose Metrics → Generate → Export
   ```

---

## 📱 Platform Scope

### Web Platform (Primary)

- **Modern browsers:** Chrome 90+, Firefox 88+, Safari 14+
- **Responsive design:** Desktop, tablet, mobile
- **Offline capability:** Service worker, IndexedDB
- **PWA:** Installable on Android, desktop

### Mobile App (v2)

- **iOS:** React Native, targeting iOS 14+
- **Android:** React Native, targeting Android 10+
- **Features:** Batch tracking, quick approvals, notifications
- **Timeline:** Month 7-12

### API Platform (v2)

- **REST API:** Full API access for integrations
- **GraphQL:** Modern query interface (v2)
- **Webhooks:** Real-time event notifications
- **SDKs:** Python, Node.js, PHP, Java

---

## 💾 Data Architecture

### Database Schema (PostgreSQL)

**Core Tables:**
- `organizations` - Tenant data
- `users` - User accounts and credentials
- `payment_batches` - Batch groupings
- `payments` - Individual payment records
- `reconciliations` - Reconciliation records
- `audit_logs` - Complete action history

**Relationships:**
```
Organization (1) ──→ (Many) Users
Organization (1) ──→ (Many) Batches
Batch (1) ──→ (Many) Payments
Payment (1) ──→ (0-1) Reconciliation
```

### Backup & Recovery

- **Daily backups:** Automated PostgreSQL snapshots
- **Retention:** 30-day retention
- **Recovery Time Objective (RTO):** <1 hour
- **Recovery Point Objective (RPO):** <1 hour

---

## 🚀 Deployment & Infrastructure

### Development

```bash
docker-compose up -d          # PostgreSQL
npm run dev                   # Both frontend & backend
```

### Production (AWS)

- **Compute:** EC2 (t3.medium minimum)
- **Database:** RDS PostgreSQL (db.t3.micro minimum)
- **Cache:** ElastiCache Redis
- **Storage:** S3 for uploads
- **CDN:** CloudFront for static assets
- **Monitoring:** CloudWatch, Sentry

### CI/CD Pipeline

```
GitHub Push
    ↓
GitHub Actions
    ├─ Lint (ESLint, Prettier)
    ├─ Type Check (TypeScript)
    ├─ Test (Jest unit tests)
    ├─ Security Scan (OWASP, Snyk)
    └─ Build Docker images
        ↓
Deploy to AWS
    ├─ Backend service
    ├─ Frontend static hosting
    └─ Database migrations
        ↓
Health Checks & Monitoring
```

---

## 📊 Financial Projections

### Startup Costs

| Item | Cost | Notes |
|------|------|-------|
| AWS Infrastructure | $200/month | EC2, RDS, CDN |
| Domain & SSL | $15/year | Registrar + certificate |
| Monitoring Tools | $50/month | Sentry, CloudWatch |
| **Total Monthly** | **~$250** | Lean startup model |

### Revenue Projections

```
Year 1:
├─ Pilot Phase (Mo 1-3): 5 customers × $200 = $1,000/month
├─ Growth Phase (Mo 4-6): 15 customers × $250 = $3,750/month
├─ Scale Phase (Mo 7-9): 30 customers × $300 = $9,000/month
└─ Expansion (Mo 10-12): 50 customers × $350 = $17,500/month

Total Year 1 Revenue: ~$50,000
```

### Unit Economics

```
Customer Acquisition Cost (CAC): $500
Lifetime Value (LTV): $5,000+
LTV:CAC Ratio: 10:1 (Excellent)

Annual Customer Retention: 95%
Annual Churn: 5%
```

---

## 📚 Documentation

### For Users
- **[Getting Started Guide](QUICK_START.md)** - 5-minute setup
- **[Feature Walkthrough](docs/features/)** - Detailed feature guides
- **[API Reference](docs/deployment/)** - API documentation
- **[FAQ](docs/)** - Common questions and troubleshooting

### For Developers
- **[Developer Guide](DEVELOPER_GUIDE_V2.md)** - Architecture, patterns
- **[Quick Reference](DEV_QUICK_REF.md)** - Common tasks, shortcuts
- **[Architecture Docs](docs/architecture/)** - System design
- **[Testing Guide](docs/testing/)** - Test strategies and examples

### For Operations
- **[Deployment Guide](docs/deployment/)** - Production setup
- **[Monitoring Guide](docs/deployment/)** - Health checks, alerts
- **[Troubleshooting](docs/deployment/)** - Common issues

---

## 🎓 Learning & Development

### Technology Decisions

This platform uses:
- **TypeScript** - Type safety for full-stack development
- **React + Vite** - Modern frontend with fast builds
- **Express + Node.js** - Lightweight, event-driven backend
- **PostgreSQL** - Reliable, ACID-compliant database
- **Docker** - Consistent development and production environments

### Why These Technologies?

1. **TypeScript** - Catches bugs early, excellent DX
2. **Vite** - 10x faster than Webpack
3. **Express** - Minimal framework, huge ecosystem
4. **PostgreSQL** - ACID transactions critical for payments
5. **Docker** - Consistent environments across team

---

## 🔮 Long-Term Vision

### Year 2: Regional Expansion

**Goals:** 100+ customers across East Africa, $50K+/month ARR

- Launch in Kenya (M-Pesa), Tanzania (Tigo Pesa), Uganda
- Enterprise sales team
- Advanced analytics and AI features
- Mobile app launch

### Year 3: Category Leadership

**Goals:** Category-defining platform, 500+ customers, $200K+/month ARR

- Africa-wide presence (15+ countries)
- AI-powered intelligence (fraud detection, routing optimization)
- White-label solutions for mobile money providers
- Strategic partnerships with fintech platforms

### Year 5: Continental Player

**Goals:** 2,000+ customers, $1M+/month ARR, Series B funding

- Operating system for mobile money operations across Africa
- Developer ecosystem (3rd-party integrations, marketplace)
- Enterprise offerings (self-hosted, custom solutions)
- Acquisition target for major fintech/payment platforms

---

## 📞 Contact & Support

**Website:** [amr.mw](https://amr.mw) (Coming Soon)  
**Email:** hello@amr.mw  
**Product Issues:** GitHub Issues  
**Sales Inquiries:** sales@amr.mw

---

**Document Prepared:** July 21, 2026  
**Next Review:** October 21, 2026
