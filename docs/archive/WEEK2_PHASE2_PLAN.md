# Week 2 Phase 2: Payment-SMS Integration Plan

**Status**: Ready to Implement  
**Timeline**: 2-3 days  
**Objective**: Show SMS history in payment details and auto-update statuses

---

## 📦 What We're Building

When a user views a payment:

1. ✅ See when SMS fallback was triggered
2. ✅ See SMS confirmation status (pending/received)
3. ✅ See parsed payment data from SMS
4. ✅ Timeline showing payment → SMS → confirmation
5. ✅ Retry button if SMS failed
6. ✅ Link to full SMS log

---

## 🔧 Backend Changes Needed

### 1. Extend Payment API Response (1 hour)

**File**: `/backend/src/routes/payment-routes.ts`

**Change**: Add SMS logs to payment detail endpoint

```typescript
// GET /api/payments/:id should return:
{
  id: "payment-123",
  amount: 1000,
  status: "COMPLETED",
  // ... existing fields

  // NEW - SMS data
  smsLogs: [
    {
      id: "sms-1",
      direction: "OUTGOING",
      provider: "AIRTEL",
      message: "K1000 to 265888...",
      status: "DELIVERED",
      parsedData: { reference: "REF-001" },
      createdAt: "2026-01-19T14:30:00Z"
    },
    {
      id: "sms-2",
      direction: "INCOMING",
      provider: "AIRTEL",
      message: "Transaction successful...",
      status: "PARSED",
      parsedData: { status: "success" },
      createdAt: "2026-01-19T14:35:00Z"
    }
  ]
}
```

**Implementation**:

```typescript
// In payment.service.ts
async getPaymentDetail(id: string) {
  return await this.db.payment.findUnique({
    where: { id },
    include: {
      recipient: true,
      smsLogs: {
        orderBy: { createdAt: 'desc' }
      }
    }
  });
}
```

### 2. Payment-SMS Status Sync (1 hour)

**File**: `/backend/src/services/sms/sms-gateway.service.ts`

**Add**: Auto-update payment status when SMS is parsed

```typescript
async handleIncomingSMS(payload: IncomingSMSWebhook) {
  // Parse SMS
  const parsed = smsParserService.parse(payload.message);

  if (parsed && parsed.success) {
    // Update payment status based on SMS
    await this.db.payment.update({
      where: { reference: parsed.data.reference },
      data: {
        status: parsed.data.status === 'success' ? 'COMPLETED' : 'FAILED',
        providerRef: parsed.data.reference,
        completedAt: parsed.data.timestamp
      }
    });

    // Log this synchronization
    logger.info('Payment status updated from SMS', {
      reference: parsed.data.reference,
      newStatus: parsed.data.status
    });
  }
}
```

### 3. SMS Retry Endpoint (30 min)

**File**: `/backend/src/routes/sms-routes.ts`

**Add**: POST `/api/payments/:paymentId/sms/retry`

```typescript
router.post(
  "/payments/:paymentId/sms/retry",
  authenticate,
  async (req, res) => {
    const { paymentId } = req.params;

    // Get payment
    const payment = await db.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment) {
      return res.status(404).json({ error: "Payment not found" });
    }

    // Resend SMS notification
    try {
      const result = await smsGatewayService.sendSMS({
        toNumber: payment.phoneNumber,
        message: `Payment K${payment.amount} to ${payment.recipientId}...`,
      });

      res.json({ success: true, messageId: result.messageId });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);
```

---

## 🎨 Frontend Changes Needed

### 1. Payment Detail Component (2 hours)

**File**: `/frontend/src/pages/PaymentDetailPage.tsx` or equivalent

**Add SMS Section**:

```tsx
import SMSTimeline from "@/components/SMSTimeline";

export const PaymentDetailPage = ({ paymentId }) => {
  const { data: payment } = useQuery(["payment", paymentId], () =>
    api.getPayment(paymentId),
  );

  return (
    <div className="space-y-6">
      {/* Existing payment details */}
      <PaymentInfo payment={payment} />

      {/* NEW: SMS Section */}
      {payment?.smsLogs?.length > 0 && (
        <SMSSection smsLogs={payment.smsLogs} paymentId={paymentId} />
      )}
    </div>
  );
};
```

### 2. SMS Timeline Component (1.5 hours)

**File**: `/frontend/src/components/SMSTimeline.tsx` (NEW)

**Features**:

- Vertical timeline showing payment → SMS → confirmation
- Status badges and icons
- Timestamps
- Parsed data display
- Retry button

```tsx
interface SMSTimelineProps {
  smsLogs: SMSLog[];
  paymentId: string;
}

export const SMSTimeline: React.FC<SMSTimelineProps> = ({
  smsLogs,
  paymentId,
}) => {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">SMS History</h3>

      {smsLogs.map((log, index) => (
        <TimelineItem
          key={log.id}
          log={log}
          isFirst={index === 0}
          isLast={index === smsLogs.length - 1}
          paymentId={paymentId}
        />
      ))}
    </div>
  );
};
```

### 3. SMS Status Badge (30 min)

**File**: `/frontend/src/components/SMSStatusBadge.tsx` (NEW)

```tsx
export const SMSStatusBadge = ({ status, direction }) => {
  const icons = {
    SENT: <Send className="w-4 h-4" />,
    DELIVERED: <CheckCircle2 className="w-4 h-4" />,
    FAILED: <AlertCircle className="w-4 h-4" />,
    QUEUED: <Clock className="w-4 h-4" />,
    PARSED: <CheckSquare className="w-4 h-4" />,
  };

  const colors = {
    SENT: "bg-blue-100 text-blue-800",
    DELIVERED: "bg-green-100 text-green-800",
    FAILED: "bg-red-100 text-red-800",
    QUEUED: "bg-yellow-100 text-yellow-800",
    PARSED: "bg-purple-100 text-purple-800",
  };

  return (
    <div
      className={`flex items-center gap-2 px-3 py-1 rounded-full ${colors[status]}`}
    >
      {icons[status]}
      <span className="text-sm font-medium">{status}</span>
    </div>
  );
};
```

### 4. Payment List Integration (1 hour)

**File**: `/frontend/src/pages/PaymentListPage.tsx`

**Add SMS status indicator to each row**:

```tsx
<table>
  <thead>
    <tr>
      <th>Date</th>
      <th>Recipient</th>
      <th>Amount</th>
      <th>Payment Status</th>
      <th>SMS Status</th> {/* NEW */}
      <th>Actions</th>
    </tr>
  </thead>
  <tbody>
    {payments.map((payment) => (
      <tr key={payment.id}>
        {/* ... existing columns ... */}
        <td>
          {payment.smsLogs?.[0] && (
            <SMSStatusBadge
              status={payment.smsLogs[0].status}
              direction={payment.smsLogs[0].direction}
            />
          )}
        </td>
      </tr>
    ))}
  </tbody>
</table>
```

---

## 📊 New Database Queries Needed

Already set up in Prisma! Just need to use:

```typescript
// Get payment with SMS logs
const payment = await db.payment.findUnique({
  where: { id: paymentId },
  include: {
    smsLogs: {
      orderBy: { createdAt: "desc" },
    },
  },
});

// Get payments with latest SMS status
const payments = await db.payment.findMany({
  where: { batchId },
  include: {
    smsLogs: {
      orderBy: { createdAt: "desc" },
      take: 1, // Only latest SMS
    },
  },
});
```

---

## 🎯 Implementation Checklist

**Backend (4-5 hours)**:

- [ ] Extend payment API to include smsLogs
- [ ] Add SMS status sync in sms-gateway.service
- [ ] Add SMS retry endpoint
- [ ] Test payment-SMS relationship queries
- [ ] Update API documentation

**Frontend (3-4 hours)**:

- [ ] Create SMSTimeline component
- [ ] Create SMSStatusBadge component
- [ ] Integrate SMS section in PaymentDetailPage
- [ ] Add SMS column to PaymentListPage
- [ ] Test with real data
- [ ] Mobile responsive check

**Testing (2-3 hours)**:

- [ ] Test payment creation → SMS log creation
- [ ] Test payment status sync from SMS
- [ ] Test retry SMS functionality
- [ ] E2E: Batch → Payment → SMS → Confirmation
- [ ] Load test 100+ payments with SMS

---

## 🚀 Timeline

**Day 1 (2-3 hours)**:

- Implement backend payment-SMS sync
- Create SMS timeline components
- Basic frontend integration

**Day 2 (2-3 hours)**:

- Polish UI/UX
- Add retry functionality
- Payment list integration
- Mobile responsiveness

**Day 3 (1-2 hours)**:

- Testing and bug fixes
- Documentation updates
- Ready for staging deployment

---

## 💡 Advanced Features (Phase 3+)

- [ ] Real-time SMS updates via WebSocket
- [ ] SMS confirmation auto-reconciliation
- [ ] Automatic payment completion from SMS
- [ ] SMS retry strategy (exponential backoff)
- [ ] Batch SMS retry operation
- [ ] SMS parsing confidence score display
- [ ] Provider comparison (which provider confirmed fastest)
- [ ] Analytics: SMS success rates by provider/time

---

## 📋 Success Criteria

✅ Phase 2 Complete when:

1. Payment detail page shows SMS history
2. SMS status visible in payment list
3. Retry button works and resends SMS
4. Status auto-syncs from SMS confirmation
5. All E2E tests passing
6. Mobile fully responsive
7. Documentation updated

---

_Next: Start backend integration (Payment-SMS sync)_
