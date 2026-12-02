# Payment Retry System - Integration Guide

**How to integrate the retry system into your existing application**

---

## Backend Integration

### 1. Register the Retry Routes in Express App

**File**: `backend/src/app.ts` or `backend/src/server.ts`

```typescript
import express from "express";
import paymentRetryRoutes from "./routes/payment-retry.routes";
import { authenticate } from "./middleware/auth";

const app = express();

// ... other middleware and routes ...

// Register payment retry routes
app.use("/api", authenticate, paymentRetryRoutes);

// ... rest of app ...

export default app;
```

### 2. Initialize Retry Service in Payment Service

**File**: `backend/src/services/payment.service.ts`

```typescript
import { PaymentRetryService } from "./payment-retry.service";
import { NotificationService } from "./notification-service";
import { prisma } from "../config/db";

export class PaymentService {
  private retryService: PaymentRetryService;

  constructor() {
    this.retryService = new PaymentRetryService(
      prisma,
      this,
      new NotificationService(),
    );
  }

  async processPayment(paymentId: string) {
    try {
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
      });

      // ... process payment ...

      // If success
      await prisma.payment.update({
        where: { id: paymentId },
        data: { status: "COMPLETED" },
      });
    } catch (error) {
      // On failure, schedule retry
      await this.retryService.scheduleRetry(
        paymentId,
        { maxRetries: 3, strategy: "exponential" },
        "auto",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  }
}
```

### 3. Start Background Job

**Option A**: Run as separate process

```bash
# In Dockerfile or package.json script
node -r ts-node/register src/jobs/payment-retry-job.ts
```

**Option B**: Integrate into existing job scheduler (Bull, BullMQ, etc.)

```typescript
import { Queue } from 'bullmq';
import { PaymentRetryService } from './services/payment-retry.service';

const retryQueue = new Queue('payment-retries');

retryQueue.process(async (job) => {
  const retryService = new PaymentRetryService(...);
  return await retryService.executeRetry(job.data.paymentId);
});

// Schedule recurring task
retryQueue.add(
  'execute-pending',
  {},
  { repeat: { every: 30000 } } // Every 30 seconds
);
```

---

## Frontend Integration

### 1. Add Retry Status to Payment Detail Page

**File**: `frontend/src/pages/PaymentDetail.tsx`

```typescript
import { PaymentRetryManagement } from '@/components/PaymentRetryManagement';

export const PaymentDetailPage = ({ paymentId }: Props) => {
  const { data: payment } = useQuery(['payment', paymentId], () =>
    apiClient.get(`/payments/${paymentId}`)
  );

  return (
    <div className="space-y-8">
      {/* Existing payment details */}
      <PaymentSummary payment={payment} />

      {/* Add retry management section */}
      {payment.status === 'FAILED' || payment.retryCount > 0 ? (
        <PaymentRetryManagement
          payment={payment}
          onRetry={() => {
            // Refetch payment data
          }}
        />
      ) : null}

      {/* Other sections */}
      <PaymentHistory payment={payment} />
    </div>
  );
};
```

### 2. Add Retry Dashboard to Admin Panel

**File**: `frontend/src/pages/AdminPanel.tsx`

```typescript
import { RetryMonitoringDashboard } from '@/components/RetryMonitoringDashboard';
import { useState } from 'react';

export const AdminPanel = () => {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-8">
      <div className="flex gap-4">
        <button
          onClick={() => setActiveTab('overview')}
          className={activeTab === 'overview' ? 'active' : ''}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('retries')}
          className={activeTab === 'retries' ? 'active' : ''}
        >
          Retry Management
        </button>
      </div>

      {activeTab === 'overview' && <OverviewDashboard />}
      {activeTab === 'retries' && <RetryMonitoringDashboard />}
    </div>
  );
};
```

### 3. Add Retry Status Badge to Payment Lists

**File**: `frontend/src/components/PaymentList.tsx`

```typescript
import { usePaymentRetry } from '@/hooks/usePaymentRetry';
import { Clock, AlertTriangle, CheckCircle } from 'lucide-react';

const PaymentRow = ({ payment }) => {
  const getStatusIcon = () => {
    if (payment.isDeadLettered) {
      return <AlertTriangle className="text-red-600" />;
    }
    if (payment.nextRetryAt && new Date(payment.nextRetryAt) > new Date()) {
      return <Clock className="text-yellow-600" />;
    }
    if (payment.status === 'COMPLETED') {
      return <CheckCircle className="text-green-600" />;
    }
    return null;
  };

  return (
    <tr>
      <td>{payment.phoneNumber}</td>
      <td>{payment.amount}</td>
      <td className="flex items-center gap-2">
        {getStatusIcon()}
        {payment.status}
      </td>
      {payment.retryCount > 0 && (
        <td className="text-sm text-gray-500">
          Attempt {payment.retryCount}/{payment.maxRetries}
        </td>
      )}
    </tr>
  );
};
```

---

## Environment Configuration

### Backend .env

```env
# Retry configuration (optional, uses defaults if not set)
RETRY_MAX_ATTEMPTS=3
RETRY_STRATEGY=exponential
RETRY_INITIAL_DELAY_MS=1000
RETRY_MAX_DELAY_MS=60000

# Job scheduler
JOB_SCHEDULER_ENABLED=true
JOB_RETRY_INTERVAL_MS=30000
JOB_DEADLETTER_CHECK_MS=300000
JOB_CLEANUP_INTERVAL_MS=3600000
```

### Load Configuration

**File**: `backend/src/config/retry.config.ts`

```typescript
export const retryConfig = {
  maxRetries: parseInt(process.env.RETRY_MAX_ATTEMPTS || "3"),
  strategy: (process.env.RETRY_STRATEGY || "exponential") as RetryStrategy,
  initialDelayMs: parseInt(process.env.RETRY_INITIAL_DELAY_MS || "1000"),
  maxDelayMs: parseInt(process.env.RETRY_MAX_DELAY_MS || "60000"),
};

export const jobConfig = {
  enabled: process.env.JOB_SCHEDULER_ENABLED !== "false",
  retryIntervalMs: parseInt(process.env.JOB_RETRY_INTERVAL_MS || "30000"),
  deadLetterCheckMs: parseInt(process.env.JOB_DEADLETTER_CHECK_MS || "300000"),
  cleanupIntervalMs: parseInt(process.env.JOB_CLEANUP_INTERVAL_MS || "3600000"),
};
```

---

## Docker Integration

### Backend Dockerfile (with Retry Job)

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source
COPY . .

# Build TypeScript
RUN npm run build

# Start both API server and retry job
# Option 1: Use supervisor or pm2
RUN npm install -g pm2

COPY ecosystem.config.js .

CMD ["pm2-runtime", "start", "ecosystem.config.js"]
```

### ecosystem.config.js (Process Manager)

```javascript
module.exports = {
  apps: [
    {
      name: "amr-api",
      script: "./dist/server.js",
      instances: 1,
      exec_mode: "fork",
    },
    {
      name: "amr-retry-job",
      script: "./dist/jobs/payment-retry-job.js",
      instances: 1,
      exec_mode: "fork",
    },
  ],
};
```

### Docker Compose (with Retry Job)

```yaml
version: "3.8"

services:
  amr-api:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://...
      - JOB_SCHEDULER_ENABLED=true
    depends_on:
      - postgres
      - redis
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

---

## Monitoring Integration

### Prometheus Metrics

**File**: `backend/src/config/metrics.ts`

```typescript
import { register, Counter, Gauge } from "prom-client";

export const retryMetrics = {
  // Counter for total retries
  retriesTotal: new Counter({
    name: "payment_retries_total",
    help: "Total payment retry attempts",
    labelNames: ["status", "strategy"],
  }),

  // Gauge for pending retries
  retryPending: new Gauge({
    name: "payment_retries_pending",
    help: "Number of payments pending retry",
  }),

  // Gauge for dead-lettered
  deadLettered: new Gauge({
    name: "payment_dead_lettered",
    help: "Number of dead-lettered payments",
  }),

  // Histogram for retry duration
  retryDuration: new Histogram({
    name: "payment_retry_duration_seconds",
    help: "Duration of payment retry execution",
    labelNames: ["status"],
  }),
};

// Endpoint for Prometheus
app.get("/metrics", (req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(register.metrics());
});
```

---

## Alerting

### Slack Notification on Dead Letter

**File**: `backend/src/jobs/payment-retry-job.ts`

```typescript
import axios from "axios";

async function alertDeadLetterQueue() {
  const deadLettered = await paymentRetryService.getDeadLetteredPayments();

  if (deadLettered.length > 0) {
    // Send Slack alert
    await axios.post(process.env.SLACK_WEBHOOK_URL!, {
      text: `⚠️ ${deadLettered.length} payments in dead-letter queue`,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Payment Dead-Letter Alert*\n${deadLettered.length} payments need manual review`,
          },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: deadLettered
              .slice(0, 5)
              .map(
                (p) =>
                  `• ${p.phoneNumber} - MK ${p.amount} (${p.deadLetterReason})`,
              )
              .join("\n"),
          },
        },
        {
          type: "actions",
          elements: [
            {
              type: "button",
              text: { type: "plain_text", text: "View Dashboard" },
              url: `${process.env.APP_URL}/admin/retries`,
            },
          ],
        },
      ],
    });
  }
}
```

---

## Testing Integration

### Setup Test Database

```typescript
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

beforeAll(async () => {
  // Run migrations
  await exec("npx prisma migrate deploy");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Payment Retry Integration", () => {
  it("should retry and succeed", async () => {
    // Create test payment
    const payment = await prisma.payment.create({
      data: {
        batchId: "test-batch",
        phoneNumber: "265888123456",
        amount: new Decimal("1000"),
        status: "FAILED",
      },
    });

    // Schedule retry
    const result = await paymentRetryService.scheduleRetry(payment.id);
    expect(result.success).toBe(true);

    // Verify payment updated
    const updated = await prisma.payment.findUnique({
      where: { id: payment.id },
    });
    expect(updated?.nextRetryAt).toBeDefined();
    expect(updated?.retryCount).toBe(1);
  });
});
```

---

## Deployment Checklist

Before going to production:

- [ ] Backend routes registered in Express app
- [ ] Payment service initializes retry service
- [ ] Background job scheduled and running
- [ ] Frontend components integrated
- [ ] Retry hooks available in app
- [ ] Dashboard accessible to admins
- [ ] Monitoring/alerts configured
- [ ] Docker image includes retry job
- [ ] Environment variables set
- [ ] Database migrations applied
- [ ] Tests passing (unit + integration)
- [ ] Team trained on usage
- [ ] Documentation available

---

## Quick Start (5 minutes)

1. **Verify files exist**:

   ```bash
   ls -la backend/src/services/payment-retry.service.ts
   ls -la backend/src/routes/payment-retry.routes.ts
   ls -la backend/src/jobs/payment-retry-job.ts
   ls -la frontend/src/components/PaymentRetryManagement.tsx
   ls -la frontend/src/hooks/usePaymentRetry.ts
   ```

2. **Register routes** (add to Express app):

   ```typescript
   import paymentRetryRoutes from "./routes/payment-retry.routes";
   app.use("/api", paymentRetryRoutes);
   ```

3. **Start background job**:

   ```bash
   npm run start:retry-job
   # or
   node -r ts-node/register src/jobs/payment-retry-job.ts
   ```

4. **Add to payment detail page**:

   ```typescript
   import { PaymentRetryManagement } from "@/components/PaymentRetryManagement";
   // Add <PaymentRetryManagement payment={payment} />
   ```

5. **Test**:
   ```bash
   curl -X POST http://localhost:3000/api/payments/test-id/retry \
     -H "Authorization: Bearer <token>" \
     -H "Content-Type: application/json"
   ```

Done! Payment retry system is now integrated. ✅

---

**For detailed documentation, see `PAYMENT_RETRY_SYSTEM_COMPLETE.md`**
