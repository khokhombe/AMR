# 🧪 Week 2 Phase 2 - Manual Testing Checklist

**Status**: 🟢 READY FOR TESTING  
**Date**: January 19, 2026  
**Backend**: ✅ Running (port 3000)  
**Frontend**: ✅ Running (port 5173)

---

## PHASE 1: Frontend UI Testing

### 1.1 Application Loads

**Action**: Go to http://localhost:5173/  
**Expected**:

- [ ] Page loads without errors
- [ ] No red errors in console
- [ ] Dashboard/Login page visible

**Result**: ⏳ TEST NOW

---

### 1.2 Navigation Works

**Action**:

1. Click "Payments" in sidebar
2. Verify page loads

**Expected**:

- [ ] Page transitions smoothly
- [ ] URL changes to /payments
- [ ] Payment list appears

**Result**: ⏳ TEST NOW

---

### 1.3 Payment List Display

**Action**: View payments page

**Expected**:

- [ ] List of payments shows
- [ ] Each payment has: Amount, Recipient, Status, SMS Status
- [ ] SMS Status column shows (NEW feature)
- [ ] SMS Status has colored badge

**Result**: ⏳ TEST NOW

---

### 1.4 SMS Status Column

**Action**: Look at SMS Status column

**Expected**:

- [ ] Column header says "SMS Status"
- [ ] Each row has a badge (blue, green, red, yellow, or purple)
- [ ] Badge has icon + label
- [ ] Colors match status type

**Result**: ⏳ TEST NOW

---

## PHASE 2: Payment Detail Page Testing

### 2.1 Click Payment Row

**Action**: Click anywhere on a payment row

**Expected**:

- [ ] Page navigates to /payments/{paymentId}
- [ ] URL updates correctly
- [ ] Detail page loads
- [ ] Payment info displays

**Result**: ⏳ TEST NOW

---

### 2.2 Payment Information Display

**Action**: On payment detail page, review left panel

**Expected**:

- [ ] Payment amount shows (in K format)
- [ ] Recipient phone number visible
- [ ] Transaction reference displayed
- [ ] Timestamps shown (sentAt, confirmedAt)
- [ ] All data readable and formatted

**Result**: ⏳ TEST NOW

---

### 2.3 Payment Status Card

**Action**: On payment detail page, review right panel

**Expected**:

- [ ] "Payment Status" badge visible
- [ ] Status color correct (green=completed, etc)
- [ ] "Latest SMS Status" badge visible
- [ ] SMS status color correct

**Result**: ⏳ TEST NOW

---

## PHASE 3: SMS Timeline Testing

### 3.1 SMS Timeline Renders

**Action**: Scroll down to SMS Timeline section

**Expected**:

- [ ] Section title "SMS History" or "SMS Timeline" visible
- [ ] SMS events displayed as vertical timeline
- [ ] Timeline line connects events
- [ ] No console errors

**Result**: ⏳ TEST NOW

---

### 3.2 Timeline Event Structure

**Action**: Look at first SMS event in timeline

**Expected**:

- [ ] Event has icon (status-based)
- [ ] Event has colored background
- [ ] Shows direction (← INCOMING or → OUTGOING)
- [ ] Shows provider (AIRTEL, MPAMBA, etc)
- [ ] Shows timestamp (formatted date/time)

**Result**: ⏳ TEST NOW

---

### 3.3 SMS Message Content

**Action**: Look at SMS event message section

**Expected**:

- [ ] Full SMS text displayed in white card
- [ ] Message is readable and complete
- [ ] Phone numbers shown (from/to)
- [ ] Message ID visible

**Result**: ⏳ TEST NOW

---

### 3.4 Parsed Data Display

**Action**: Look for parsed data section (if available)

**Expected**:

- [ ] If SMS was parsed: "Parsed Data" box visible
- [ ] Shows parsed reference
- [ ] Shows parsed amount
- [ ] Shows parsed status
- [ ] Data highlighted in blue

**Result**: ⏳ TEST NOW

---

### 3.5 Timeline Styling

**Action**: Review colors and layout

**Expected**:

- [ ] Colors are distinct and readable
- [ ] Timeline is vertically aligned
- [ ] No overlapping text
- [ ] Mobile responsive (test on small screen)
- [ ] Events ordered by date (newest first)

**Result**: ⏳ TEST NOW

---

## PHASE 4: Retry SMS Functionality

### 4.1 Failed SMS Visibility

**Action**: Find a payment with a FAILED SMS

**Expected**:

- [ ] Timeline shows FAILED status clearly
- [ ] Failed event has red icon
- [ ] Error message shown (if available)

**Result**: ⏳ TEST NOW

---

### 4.2 Retry Button Appears

**Action**: Look for retry button on failed SMS event

**Expected**:

- [ ] "Retry SMS" button visible on failed event
- [ ] Button has clear styling (clickable appearance)
- [ ] Button only appears on FAILED status (not others)

**Result**: ⏳ TEST NOW

---

### 4.3 Retry Functionality

**Action**: Click "Retry SMS" button

**Expected**:

- [ ] Button shows loading state
- [ ] Request sent to backend
- [ ] Timeline updates with new SMS event
- [ ] New event shows status: SENT
- [ ] Timestamp is current

**Result**: ⏳ TEST NOW

---

### 4.4 Retry Success Feedback

**Action**: After retry completes

**Expected**:

- [ ] Button returns to normal state
- [ ] No error message shown
- [ ] New SMS log appears at top of timeline
- [ ] Count of SMS logs increased

**Result**: ⏳ TEST NOW

---

## PHASE 5: Navigation & Error Handling

### 5.1 Back Button Works

**Action**: Click back button on payment detail page

**Expected**:

- [ ] Returns to payment list
- [ ] Scroll position preserved (if possible)
- [ ] Page load smooth

**Result**: ⏳ TEST NOW

---

### 5.2 Browser Back Works

**Action**: Use browser back button

**Expected**:

- [ ] Returns to previous page
- [ ] URL correct
- [ ] Page state preserved

**Result**: ⏳ TEST NOW

---

### 5.3 Direct URL Access

**Action**: Go directly to /payments/{paymentId} URL

**Expected**:

- [ ] Page loads correctly
- [ ] Payment data loads
- [ ] SMS timeline loads
- [ ] No routing errors

**Result**: ⏳ TEST NOW

---

### 5.4 Invalid Payment ID

**Action**: Go to /payments/invalid-id-123

**Expected**:

- [ ] Error message shown
- [ ] "Payment not found" or similar
- [ ] Back button available
- [ ] No crash

**Result**: ⏳ TEST NOW

---

### 5.5 Network Error Handling

**Action**: Stop backend, try loading payment detail

**Expected**:

- [ ] Error message shown
- [ ] "Failed to load payment" or similar
- [ ] No blank page
- [ ] Back button works
- [ ] Retry button available (optional)

**Result**: ⏳ TEST NOW

---

## PHASE 6: TypeScript & Code Quality

### 6.1 Console Errors

**Action**: Open browser DevTools console (F12)

**Expected**:

- [ ] No red error messages
- [ ] No TypeScript errors
- [ ] No "undefined" warnings
- [ ] No 404s for resources

**Result**: ⏳ TEST NOW

---

### 6.2 Network Tab

**Action**: Open Network tab, reload payment detail page

**Expected**:

- [ ] GET /api/payments/{id} returns 200
- [ ] Response includes smsLogs
- [ ] No failed requests
- [ ] Response time < 500ms

**Result**: ⏳ TEST NOW

---

### 6.3 Responsive Design

**Action**: Test on mobile view (DevTools)

**Expected**:

- [ ] Payment detail layout responsive
- [ ] Timeline readable on small screen
- [ ] Buttons clickable on mobile
- [ ] Text not cut off
- [ ] Images scaled properly

**Result**: ⏳ TEST NOW

---

## PHASE 7: Data Integration

### 7.1 SMS Logs Are Linked

**Action**: Check if SMS logs associated with payment

**Expected**:

- [ ] SMS logs show in timeline
- [ ] Logs are for correct payment (phoneNumber matches)
- [ ] Count matches payment activity

**Result**: ⏳ TEST NOW

---

### 7.2 Status Badge Accuracy

**Action**: Compare SMS Status badge to latest SMS

**Expected**:

- [ ] Badge shows latest SMS status
- [ ] Badge color matches timeline latest status
- [ ] They stay in sync

**Result**: ⏳ TEST NOW

---

### 7.3 Date Ordering

**Action**: Review SMS timeline order

**Expected**:

- [ ] SMS events ordered by createdAt DESC
- [ ] Newest SMS at top
- [ ] Timestamps in correct order
- [ ] No duplicate timestamps

**Result**: ⏳ TEST NOW

---

## PHASE 8: Feature Completeness

### 8.1 New Components Exist

**Expected**:

- [ ] SMSTimeline.tsx exists in /frontend/src/components/
- [ ] SMSStatusBadge.tsx exists in /frontend/src/components/
- [ ] PaymentDetailPage.tsx exists in /frontend/src/pages/

**Result**: ⏳ TEST NOW

---

### 8.2 Routes Configured

**Expected**:

- [ ] /payments/:paymentId route exists
- [ ] Route protected (requires auth)
- [ ] Route wrapped in ProtectedRoute
- [ ] Navigation to route works

**Result**: ⏳ TEST NOW

---

### 8.3 API Methods Exist

**Expected**:

- [ ] apiClient.getPayment(paymentId) works
- [ ] apiClient.retrySMS(paymentId) works
- [ ] Both return correct data structure

**Result**: ⏳ TEST NOW

---

### 8.4 Database Relationships

**Expected**:

- [ ] Payment has smsLogs array
- [ ] smsLogs populated when fetching payment
- [ ] Ordered by createdAt DESC
- [ ] paymentId foreign key exists

**Result**: ⏳ TEST NOW

---

## Summary

**Total Tests**: 50+  
**Priority**: All tests should PASS

### Scoring

- **45-50 PASS**: 🟢 Ready to deploy
- **40-45 PASS**: 🟡 Minor issues to fix
- **<40 PASS**: 🔴 Need rework

### Critical Tests (Must Pass)

- [ ] Frontend loads
- [ ] Payment detail page loads
- [ ] SMS timeline displays
- [ ] Retry SMS works
- [ ] Navigation works
- [ ] No console errors

---

## Notes

**Start Frontend Testing**: Open http://localhost:5173/  
**View Backend Logs**: `tail -f /tmp/backend.log`  
**Check Database**: Prisma Studio or your preferred DB tool  
**Clear Cache**: If issues, press Ctrl+Shift+Delete in browser

---

**🚀 Ready to test! Start with PHASE 1.**
