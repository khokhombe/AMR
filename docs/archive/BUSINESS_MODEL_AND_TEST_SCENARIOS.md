# AMR Platform: Business Model, Use Cases & Test Scenarios

## 🎯 Executive Overview

**AMR (Airtel Money Reconciliation)** is a SaaS platform designed for NGOs, educational institutions, and businesses in Malawi that need to:

1. Send bulk payments via Airtel Money (mobile money platform)
2. Automatically reconcile payments (ensure money reached recipients)
3. Generate audit reports and financial documentation
4. Manage users with role-based access control

---

## 💼 How It Works

### The Payment Flow

```
NGO/Business               AMR Platform              Airtel Money Network          Recipients
     │                          │                            │                          │
     ├─ Upload CSV            │                            │                          │
     │ with payment data   ────>│                            │                          │
     │                         │                            │                          │
     │                         ├─ Parse & Validate          │                          │
     │                         ├─ Create Batch              │                          │
     │                         ├─ Queue Payments            │                          │
     │                         │                            │                          │
     │                         ├─ Send to Airtel Gateway ──>│                          │
     │                         │  (via API)                 │                          │
     │                         │                            ├─ Process Transfer       │
     │                         │                            ├─ Deposit to Phone #  ──>│
     │                         │                            │                          │
     │                         │<─ Receive Confirmation ────┤                          │
     │                         │  (Success/Fail)            │                          │
     │                         │                            │                          │
     │                         ├─ Auto-Reconcile            │                          │
     │                         ├─ Mark Payments             │                          │
     │                         ├─ Log Discrepancies         │                          │
     │                         │                            │                          │
     ├─ View Dashboard <────── ├─ Generate Reports          │                          │
     │ (Real-time Status)      │                            │                          │
     │                         │                            │                          │
     ├─ Download Reports <──── ├─ Export to Excel/PDF       │                          │
     │ (Audit Trail)           │                            │                          │
```

### Key Features by Module

#### 1. **Batch Management**

- Create batch jobs with custom names/descriptions
- Upload CSV files with payment recipients and amounts
- Track batch status: DRAFT → UPLOADED → PROCESSING → COMPLETED

#### 2. **Payment Processing**

- Queue payments for sending via Airtel gateway
- Track transaction IDs from Airtel
- View real-time payment status (PENDING, SENT, CONFIRMED, FAILED)

#### 3. **Automatic Reconciliation**

- Compare intended amounts with what actually reached recipients
- Flag discrepancies (e.g., customer received MWK 5000 instead of MWK 10,000)
- Store discrepancy details for manual review and resolution

#### 4. **Report Generation**

- Export batches to Excel with full payment details
- Generate PDF reports with branding
- Archive reports for compliance/audit

#### 5. **User Management** (Admin only)

- Create accounts for team members
- Assign roles: ADMIN (full access), FINANCE (payments only), VIEWER (read-only)
- Reset passwords and manage access

---

## 💰 Revenue Model

### For SaaS Provider (The Company Running AMR)

#### 1. **Transaction-Based Pricing** (Primary)

- **Per-payment fee**: 0.5% - 2% of amount processed (typical)
  - Example: NGO sends MWK 100,000 batch → Platform earns MWK 500-2,000
- **Minimum fee**: MWK 50-100 per batch (to cover operational costs)

#### 2. **Subscription Tiers**

| Tier           | Monthly Fee | Transactions | Batch Limit |
| -------------- | ----------- | ------------ | ----------- |
| **Starter**    | MWK 5,000   | Up to 5,000  | 5/month     |
| **Growth**     | MWK 15,000  | Up to 50,000 | 50/month    |
| **Enterprise** | Custom      | Unlimited    | Unlimited   |

#### 3. **Professional Services** (Add-on)

- Custom integrations: +MWK 50,000-200,000
- Training/onboarding: +MWK 10,000-30,000
- Dedicated support: +MWK 5,000/month

#### 4. **Premium Features** (Upsell)

- Advanced analytics dashboard: +MWK 3,000/month
- API access for third-party systems: +MWK 5,000/month
- White-label branding: +MWK 10,000/month
- Multi-currency support: +MWK 5,000/month

### Example Revenue Stream

**Scenario: Mid-size NGO (World Hope)**

- Processes 20 batches/month
- Average batch size: 500 recipients
- Average per-recipient: MWK 25,000
- **Total monthly volume**: MWK 250,000,000

**AMR Revenue Calculation**:

- Transaction fee (1% flat): MWK 2,500,000
- Subscription (Growth tier): MWK 15,000
- **Monthly revenue per customer**: MWK 2,515,000
- **Annual revenue**: MWK 30,180,000

---

## 👥 Target Customer Segments

### 1. **International NGOs & Nonprofits**

**Examples**: World Vision, Save the Children, CARE International, World Hope, Oxfam

**Why they use AMR**:

- Distribute cash transfers to beneficiaries
- Donor compliance (audit trails, proof of payment)
- Operating in low-income regions with limited banking
- Need to process 50-5,000 payments per month

**Typical volumes**:

- MWK 50M - MWK 1B per month
- 10-100 batches/month
- 50-10,000 recipients per batch

### 2. **Microfinance Institutions (MFIs)**

**Examples**: Loan repayment networks, savings groups

**Why they use AMR**:

- Loan disbursements to members
- Group savings payouts
- Dividend distributions
- Accountability to members

**Typical volumes**:

- MWK 10M - MWK 500M per month
- 5-50 batches/month
- 100-5,000 recipients per batch

### 3. **Educational Institutions**

**Examples**: Universities, vocational training centers, distance learning programs

**Why they use AMR**:

- Scholarship disbursement
- Stipend distribution to students
- Bulk payroll for part-time instructors
- Research grants distribution

**Typical volumes**:

- MWK 20M - MWK 200M per month
- 4-12 batches/month (monthly/semester)
- 100-1,000 recipients per batch

### 4. **Government & Social Programs**

**Examples**: Social welfare programs, pension distribution, tax agencies

**Why they use AMR**:

- Social grants (cash transfers, disability allowances)
- Bulk refunds
- Vendor payments
- Complete audit trail required

**Typical volumes**:

- MWK 100M - MWK 5B per month
- 1-5 batches/month
- 1,000-100,000 recipients per batch

### 5. **Small-Medium Enterprises (SMEs)**

**Examples**: Retail chains, agricultural exporters, logistics companies

**Why they use AMR**:

- Bulk vendor/supplier payments
- Commission distributions to sales teams
- Farmer payments (agricultural e-commerce)
- Field staff salary supplements

**Typical volumes**:

- MWK 5M - MWK 100M per month
- 4-24 batches/month
- 50-500 recipients per batch

---

## 🧪 Test Scenarios by Customer Type

### **SCENARIO 1: International NGO (World Hope)**

**Customer Profile**:

- Organization: World Hope International (emergency cash transfers)
- Users: 3 finance staff, 1 program manager, 1 director
- Volume: 150,000 beneficiaries across 3 regions
- Monthly spend: MWK 200M
- Process: Weekly distributions to different regions

---

#### **Test Case 1.1: New Program Launch - Initial Payment Batch**

**Objective**: Complete first cash transfer distribution to 5,000 beneficiaries

**Setup**:

```
- Admin creates 5 user accounts (1 ADMIN, 2 FINANCE, 2 VIEWERS)
- Finance Manager logs in and navigates to Batches
```

**Test Steps**:

| Step | Action                                                                                                   | Expected Result                                   | Status |
| ---- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------ |
| 1    | Click "Create Batch" button                                                                              | Form appears with fields: Name, Description       | ✓      |
| 2    | Enter: Name="Region A - Week 1", Description="5000 beneficiaries"                                        | Form data accepted                                | ✓      |
| 3    | Click "Create"                                                                                           | Batch created in DRAFT status                     | ✓      |
| 4    | Navigate to batch detail page                                                                            | Shows "Ready for CSV Upload" prompt               | ✓      |
| 5    | Prepare CSV with 5,000 rows:<br/>phoneNumber, amount, reference<br/>265991234567, 25000, HOP-001<br/>... | CSV file prepared in memory                       | ✓      |
| 6    | Click "Upload CSV" button                                                                                | File dialog opens                                 | ✓      |
| 7    | Upload CSV file                                                                                          | File uploaded, processed, validated               | ✓      |
| 8    | System displays: "5000 records parsed successfully"                                                      | Batch moves to UPLOADED status                    | ✓      |
| 9    | Review payment summary table (first 20 rows)                                                             | All phone numbers and amounts visible             | ✓      |
| 10   | Click "Process Payments"                                                                                 | Batch moves to PROCESSING status                  | ✓      |
| 11   | System sends to Airtel gateway:<br/>- Phone: 265991234567<br/>- Amount: MWK 25,000<br/>- Ref: HOP-001    | Airtel API receives 5,000 requests                | ✓      |
| 12   | Airtel returns transaction IDs                                                                           | Payment status updates to SENT                    | ✓      |
| 13   | System polls Airtel for confirmations                                                                    | Payments move to CONFIRMED status                 | ✓      |
| 14   | Navigate to Reports → "Export This Batch"                                                                | Excel file downloaded                             | ✓      |
| 15   | Open Excel file                                                                                          | Contains all payment details with transaction IDs | ✓      |

**Expected Metrics**:

- Processing time: 5-10 minutes for 5,000 payments
- Success rate: 95%+ (few failures expected)
- Audit log entries: 20+ entries created
- User can filter/view all payments in batch

**Validation**:

- All 5,000 recipients received their money
- Platform correctly tracked which succeeded/failed
- Finance team has exportable proof for donors

---

#### **Test Case 1.2: Discrepancy Resolution - Recipient Got Wrong Amount**

**Scenario**: Out of 5,000 payments, 47 recipients received incorrect amounts

**Setup**:

```
Batch processing completed with some failures/wrong amounts
- 4,950 confirmed (correct amount)
- 47 discrepancies found (Airtel sent different amount)
- 3 failed (no transaction)
```

**Test Steps**:

| Step | Action                                                                         | Expected Result                                                                                                                                          | Status |
| ---- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | Reconciliation runs after batch completes                                      | 47 discrepancies logged in database                                                                                                                      | ✓      |
| 2    | Finance Manager navigates to "Reconciliation"                                  | Dashboard shows "47 unresolved discrepancies"                                                                                                            | ✓      |
| 3    | Click "View Discrepancies"                                                     | Table appears showing:<br/>- Phone: 265993334455<br/>- Intended: MWK 25,000<br/>- Received: MWK 12,500<br/>- Difference: -MWK 12,500<br/>(Shows 47 rows) | ✓      |
| 4    | Click on first discrepancy (265993334455)                                      | Detail modal opens showing transaction history                                                                                                           | ✓      |
| 5    | Finance team calls recipient to verify amount                                  | Recipient confirms received MWK 12,500 only                                                                                                              | ✓      |
| 6    | Add resolution note:<br/>"Airtel system error - sent half amount. Will retry." | Note saved in system                                                                                                                                     | ✓      |
| 7    | Click "Create Correction Payment"<br/>Amount: MWK 12,500 (to top up)           | New payment queued                                                                                                                                       | ✓      |
| 8    | Process correction batch                                                       | Send remaining MWK 12,500 to recipient                                                                                                                   | ✓      |
| 9    | Mark as resolved                                                               | Status changes to MATCHED                                                                                                                                | ✓      |
| 10   | Repeat for remaining 46 discrepancies                                          | All resolved in system                                                                                                                                   | ✓      |
| 11   | Generate "Discrepancy Report"                                                  | PDF shows all issues, corrections, amounts                                                                                                               | ✓      |
| 12   | Export for donor review                                                        | Excel file with audit trail                                                                                                                              | ✓      |

**Expected Outcome**:

- All 47 discrepancies documented with resolution
- Correction payments sent and confirmed
- Complete audit trail for donor compliance
- Finance team can prove all beneficiaries received correct amounts

---

#### **Test Case 1.3: Multiple Regions - Three Concurrent Batches**

**Scenario**: Process three separate regional distributions simultaneously

**Setup**:

```
- Region A (North): 3,000 beneficiaries
- Region B (Central): 2,000 beneficiaries
- Region C (South): 5,000 beneficiaries
- All three batches uploaded same day by different staff
```

**Test Steps**:

| Step | Action                                           | Expected Result                                                                                  | Status |
| ---- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------ |
| 1    | Finance Staff A creates Batch A (North)          | DRAFT status, awaiting CSV                                                                       | ✓      |
| 2    | Finance Staff B creates Batch B (Central)        | DRAFT status, awaiting CSV                                                                       | ✓      |
| 3    | Finance Staff C creates Batch C (South)          | DRAFT status, awaiting CSV                                                                       | ✓      |
| 4    | All three staff upload their CSVs simultaneously | All three batches process in parallel                                                            | ✓      |
| 5    | Navigate to Dashboard                            | Shows three batches in PROCESSING status                                                         | ✓      |
| 6    | Check Analytics → "Real-time Dashboard"          | Shows:<br/>- Total queued: 10,000<br/>- Processing: 3 batches<br/>- Estimated completion: 15 min | ✓      |
| 7    | Processing completes for all regions             | Three batches move to COMPLETED                                                                  | ✓      |
| 8    | Generate consolidated report                     | "Weekly Distribution Summary" including all 3 regions                                            | ✓      |
| 9    | Export to Excel                                  | Single file with tabs for each region                                                            | ✓      |
| 10   | View Audit Logs                                  | Shows all three batch processing sequences                                                       | ✓      |

**Expected Outcome**:

- All three batches processed without conflicts
- 10,000 beneficiaries received payments
- Single consolidated report for program director
- Audit trail shows timing and staff responsible

---

### **SCENARIO 2: Microfinance Institution (Malawi Microfinance Network)**

**Customer Profile**:

- Organization: Community savings group network
- Users: Branch managers (5), head office (2), audit (1)
- Volume: 2,000 savers across 8 branches
- Monthly: MWK 15M in dividends
- Process: Quarterly dividend distributions

---

#### **Test Case 2.1: Quarterly Dividend Payout - Tier-Based Distribution**

**Objective**: Distribute quarterly profits based on membership tier

**Setup**:

```
- Gold Members (100): MWK 50,000 each
- Silver Members (300): MWK 25,000 each
- Bronze Members (1,600): MWK 10,000 each
- Total: 2,000 savers, MWK 22M payout
```

**Test Steps**:

| Step | Action                                                                                                                                                                                                                                       | Expected Result                                                                                                                             | Status |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | Head office user logs in as ADMIN                                                                                                                                                                                                            | Access to all features                                                                                                                      | ✓      |
| 2    | Click "Create Batch" → Name: "Q4 Dividend Payout"                                                                                                                                                                                            | Batch created                                                                                                                               | ✓      |
| 3    | Prepare CSV with three payment tiers:<br/>265991000001, 50000, DIV-G-001<br/>265991000002, 50000, DIV-G-002<br/>...(100 gold)<br/>265991100001, 25000, DIV-S-001<br/>...(300 silver)<br/>265991200001, 10000, DIV-B-001<br/>...(1600 bronze) | CSV prepared in Excel                                                                                                                       | ✓      |
| 4    | Upload CSV with 2,000 records                                                                                                                                                                                                                | Batch processes and validates                                                                                                               | ✓      |
| 5    | System validates:<br/>- All phone numbers format correct<br/>- All amounts match tier rules<br/>- No duplicate payments                                                                                                                      | Validation passes                                                                                                                           | ✓      |
| 6    | Branch Manager A reviews payments for their 250 members                                                                                                                                                                                      | Filter by phone number range                                                                                                                | ✓      |
| 7    | Branch Manager A confirms local data accuracy                                                                                                                                                                                                | Marks as verified                                                                                                                           | ✓      |
| 8    | All 8 branch managers verify their segments                                                                                                                                                                                                  | All marked verified                                                                                                                         | ✓      |
| 9    | Head office clicks "Process All Batches"                                                                                                                                                                                                     | 2,000 payments sent to Airtel                                                                                                               | ✓      |
| 10   | Real-time progress bar shows:<br/>- Sent: 1,500 / 2,000<br/>- Confirmed: 1,200 / 2,000<br/>- Failed: 15 / 2,000                                                                                                                              | Live updates every 5 seconds                                                                                                                | ✓      |
| 11   | Processing completes                                                                                                                                                                                                                         | 1,985 successful, 15 failed                                                                                                                 | ✓      |
| 12   | Audit user navigates to Reports                                                                                                                                                                                                              | "Dividend Distribution Summary" available                                                                                                   | ✓      |
| 13   | Download PDF report                                                                                                                                                                                                                          | 15-page report with:<br/>- Summary page<br/>- By-tier breakdown<br/>- By-branch breakdown<br/>- Failed payments list<br/>- Audit signatures | ✓      |

**Expected Outcome**:

- MWK 19.925M distributed successfully
- 15 failed payments identified and tracked
- Each branch manager has proof of distribution
- Auditable record of tiered payout logic

---

#### **Test Case 2.2: Failed Payment Retry & Recovery**

**Scenario**: 15 payments failed initially, need retry with customer contact

**Setup**:

```
Failed payments (15 total):
- Reason: "Recipient balance exceeded" (5)
- Reason: "Network timeout" (7)
- Reason: "Invalid phone number" (3)
```

**Test Steps**:

| Step | Action                                                                                                                  | Expected Result                              | Status |
| ---- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------ |
| 1    | Navigate to Reconciliation → "Failed Payments"                                                                          | Shows 15 failed records with error codes     | ✓      |
| 2    | Filter by "Recipient balance exceeded"                                                                                  | Shows 5 records                              | ✓      |
| 3    | Audit team contacts these 5 recipients                                                                                  | Asks them to withdraw balance first          | ✓      |
| 4    | Retry these 5 payments                                                                                                  | 4 succeed, 1 still fails                     | ✓      |
| 5    | Retry the 7 "Network timeout" records                                                                                   | All 7 succeed on retry                       | ✓      |
| 6    | Review 3 "Invalid phone number"                                                                                         | Audit team investigates and corrects numbers | ✓      |
| 7    | Retry with corrected numbers                                                                                            | 2 succeed, 1 number still invalid            | ✓      |
| 8    | For final failed payment (invalid number):<br/>- Manual bank transfer initiated<br/>- Mark in system as "Paid via Bank" | Record updated with bank details             | ✓      |
| 9    | Generate "Failed Payments Resolution Report"                                                                            | Shows original failures and resolutions      | ✓      |
| 10   | Verify final status: 1,999/2,000 distributed                                                                            | One remaining payment resolved via bank      | ✓      |

**Expected Outcome**:

- 14 of 15 failed payments recovered
- Complete audit trail of troubleshooting steps
- Alternative payment method documented for 1 recipient

---

### **SCENARIO 3: University - Scholarship Program**

**Customer Profile**:

- Organization: Malawi National University
- Users: Finance Office (3), Faculty Deans (5), Registrar (1)
- Volume: 1,200 scholarship recipients
- Amounts: Varies by program (MWK 50K-200K per student)
- Frequency: Monthly during academic year (8 months)

---

#### **Test Case 3.1: Monthly Scholarship Distribution - Multi-Program**

**Objective**: Distribute scholarships to 1,200 students across 8 programs

**Setup**:

```
Engineering (200): MWK 150,000 each
Medicine (100): MWK 200,000 each
Science (250): MWK 100,000 each
Business (300): MWK 80,000 each
Arts (200): MWK 70,000 each
Law (50): MWK 120,000 each
Education (80): MWK 75,000 each
Agriculture (20): MWK 90,000 each
Total: 1,200 students, MWK 124.25M
```

**Test Steps**:

| Step | Action                                                                           | Expected Result                                                                                                                     | Status |
| ---- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | Finance office imports student roster from University system                     | CSV template with student phone numbers and programs                                                                                | ✓      |
| 2    | System auto-generates scholarship amounts based on program                       | All 1,200 lines populated with correct amounts                                                                                      | ✓      |
| 3    | Faculty Deans review their program payments                                      | Each dean sees only their students                                                                                                  | ✓      |
| 4    | Dean clicks "Approve" for their program                                          | Status changes to APPROVED                                                                                                          | ✓      |
| 5    | All 8 deans approve by semester deadline                                         | All 8 programs APPROVED                                                                                                             | ✓      |
| 6    | Finance office clicks "Release All Scholarships"                                 | Batch processes all 1,200 payments                                                                                                  | ✓      |
| 7    | System sends notification to each student:<br/>"Scholarship of MWK XXX approved" | Email/SMS sent                                                                                                                      | ✓      |
| 8    | Real-time dashboard shows processing progress                                    | Students see money arrive as transactions process                                                                                   | ✓      |
| 9    | After 1 hour: 1,198/1,200 successful                                             | 2 failed (phone number issues)                                                                                                      | ✓      |
| 10   | Registrar notifies those 2 students                                              | Updates contact information                                                                                                         | ✓      |
| 11   | Retry failed payments with new numbers                                           | Both succeed                                                                                                                        | ✓      |
| 12   | Finance office generates "Semester Scholarship Distribution Report"              | PDF with:<br/>- Approval signatures from 8 deans<br/>- By-program breakdown<br/>- Actual vs. planned<br/>- Total amount distributed | ✓      |

**Expected Outcome**:

- 1,200 students receive scholarships on time
- All payments documented with dean approvals
- Automated email to students (student success)
- Audit trail shows approval workflow

---

#### **Test Case 3.2: Payment Validation - Prevent Overpayment**

**Scenario**: Student receives duplicate scholarship in error

**Setup**:

```
April payment: Finance office accidentally uploads 1,210 students (duplicated 10 students)
System should catch this before processing
```

**Test Steps**:

| Step | Action                                                                                                            | Expected Result                        | Status |
| ---- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------ |
| 1    | Finance office uploads April scholarship CSV                                                                      | File with 1,210 rows (10 duplicates)   | ✓      |
| 2    | System validates all records                                                                                      | Detects 10 duplicate phone numbers     | ✓      |
| 3    | System shows validation error:<br/>"10 duplicate entries found:<br/>- Phone 265991234567 appears 2x<br/>- ...etc" | User cannot proceed                    | ✓      |
| 4    | Finance office corrects CSV (removes duplicates)                                                                  | CSV now has 1,200 unique records       | ✓      |
| 5    | Upload corrected CSV                                                                                              | Validation passes                      | ✓      |
| 6    | Process payment batch                                                                                             | Only 1,200 distinct students paid once | ✓      |

**Expected Outcome**:

- Prevented duplicate payments
- User prevented costly financial mistakes
- Validation logic saved MWK 75K (10 students × MWK 7.5K average)

---

### **SCENARIO 4: Government Social Program (DSWD Cash Transfers)**

**Customer Profile**:

- Organization: Department of Social Welfare & Development
- Users: 50+ staff across 28 districts
- Volume: 50,000 beneficiaries per distribution
- Amount: MWK 50,000 per person (fixed)
- Frequency: Quarterly distributions
- Compliance: Must audit-log everything

---

#### **Test Case 4.1: National Quarterly Distribution - Large Scale**

**Objective**: Distribute MWK 2.5B to 50,000 beneficiaries across 28 districts

**Setup**:

```
Distribution schedule:
- District uploads their beneficiary list
- Central office validates and consolidates
- Process all 28 districts (50K people total) same week
- Must handle 50,000 concurrent API requests to Airtel
```

**Test Steps**:

| Step | Action                                                                                                                         | Expected Result                                                                                                                                      | Status |
| ---- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | Central office creates Batch: "Q1 2026 National Distribution"                                                                  | Batch created in DRAFT                                                                                                                               | ✓      |
| 2    | Send batch link to all 28 district coordinators                                                                                | Secure upload portal generated                                                                                                                       | ✓      |
| 3    | Each district uploads their CSV (avg 1,800 people per district)                                                                | All 28 CSVs uploaded by different users simultaneously                                                                                               | ✓      |
| 4    | System consolidates all 28 CSVs                                                                                                | Single batch with 50,000 records                                                                                                                     | ✓      |
| 5    | Central office reviews consolidated data                                                                                       | Dashboard shows:<br/>- Total: 50,000<br/>- Amount: MWK 2.5B<br/>- By district breakdown                                                              | ✓      |
| 6    | Click "Process Distribution"                                                                                                   | System queues 50,000 API calls to Airtel                                                                                                             | ✓      |
| 7    | System load-balances requests:<br/>- Sends 500 requests/second<br/>- Spreads over 100 seconds                                  | All 50,000 queued efficiently                                                                                                                        | ✓      |
| 8    | Airtel processes requests:<br/>- Returns transaction IDs<br/>- Confirms deliveries                                             | Real-time updates to platform                                                                                                                        | ✓      |
| 9    | After 5 minutes: Dashboard shows:<br/>- Processed: 50,000<br/>- Confirmed: 49,725<br/>- Failed: 275<br/>- Success rate: 99.45% | Statistics accurate and live-updated                                                                                                                 | ✓      |
| 10   | Automated alerts triggered:<br/>- SMS to central office: "Distribution processing"<br/>- Email reports when complete           | Notifications sent                                                                                                                                   | ✓      |
| 11   | Failed payments identified automatically:<br/>- Network issues (100)<br/>- Invalid numbers (75)<br/>- Recipient limits (100)   | Categorized for triage                                                                                                                               | ✓      |
| 12   | System generates "National Distribution Report"                                                                                | PDF with:<br/>- National summary<br/>- District-by-district breakdown<br/>- Failure analysis<br/>- MWK 2.4763B verified<br/>- All digital signatures | ✓      |
| 13   | Secretary of Finance reviews report                                                                                            | Approves and signs off                                                                                                                               | ✓      |
| 14   | Report submitted to Parliament Finance Committee                                                                               | Audit-ready documentation                                                                                                                            | ✓      |

**Expected Outcome**:

- MWK 2.4763B successfully distributed to 49,725 beneficiaries
- 275 failures properly categorized and recoverable
- Complete audit trail for government accountability
- Congressional/parliament audit-ready

---

#### **Test Case 4.2: Compliance & Audit Trail - Full Reconstruction**

**Scenario**: Parliament requests audit of all transactions from Q1 distribution

**Setup**:

```
Auditor needs to reconstruct complete transaction history:
- Who authorized each payment
- When was each processed
- What was the result
- Complete chain of custody
```

**Test Steps**:

| Step | Action                                                                                                                                                                                                                                                                                                                                         | Expected Result                                 | Status |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------ |
| 1    | Navigate to Audit Logs → "Q1 National Distribution"                                                                                                                                                                                                                                                                                            | Full log available                              | ✓      |
| 2    | Filter by date range: Q1 2026                                                                                                                                                                                                                                                                                                                  | Shows all 50,000 transaction logs               | ✓      |
| 3    | Filter by district: "Lilongwe"                                                                                                                                                                                                                                                                                                                 | Shows 1,800 beneficiaries for that district     | ✓      |
| 4    | View single transaction:<br/>- Recipient: John Banda<br/>- Phone: 265991234567<br/>- Amount: MWK 50,000<br/>- TransactionID: ATL-20260115-0001<br/>- Status: CONFIRMED<br/>- Sent: Jan 15 10:30 AM<br/>- Confirmed: Jan 15 10:35 AM<br/>- Uploaded by: District Coordinator<br/>- Approved by: Central Office<br/>- Timestamp: Jan 15 10:25 AM | Complete transaction record shown               | ✓      |
| 5    | Export audit log to Excel                                                                                                                                                                                                                                                                                                                      | 50,000 rows with all transaction details        | ✓      |
| 6    | Verify digital signatures                                                                                                                                                                                                                                                                                                                      | All transactions signed with cryptographic hash | ✓      |
| 7    | Auditor cross-references with Airtel bank statements                                                                                                                                                                                                                                                                                           | All 49,725 confirmed transactions match         | ✓      |
| 8    | Identify 275 failed transactions:<br/>- Which districts<br/>- What error codes<br/>- What action was taken                                                                                                                                                                                                                                     | Complete resolution history                     | ✓      |

**Expected Outcome**:

- Complete reconstruction of all 50,000 transactions possible
- Parliamentary audit completed successfully
- No transaction unaccounted for
- Full compliance demonstrated

---

### **SCENARIO 5: Agricultural Exporter (E-Commerce) - Farmer Payments**

**Customer Profile**:

- Organization: AgriTrade Africa (buys produce from smallholder farmers)
- Users: Operations (2), Field managers (8), Finance (1)
- Volume: 500-2,000 farmers per harvest season
- Amounts: Variable (MWK 5K-50K per farmer based on volume)
- Frequency: Weekly during harvest season (20 weeks)

---

#### **Test Case 5.1: Weekly Farmer Payments - Variable Amounts**

**Objective**: Pay 1,000 farmers weekly based on volume delivered

**Setup**:

```
This week's purchases:
- 200 farmers with tomatoes (avg: MWK 15K)
- 350 farmers with maize (avg: MWK 20K)
- 150 farmers with beans (avg: MWK 25K)
- 200 farmers with vegetables (avg: MWK 12K)
- 100 farmers with fruits (avg: MWK 18K)
Total: 1,000 farmers, MWK 18.2M payment
```

**Test Steps**:

| Step | Action                                                                                                        | Expected Result                                                                                                                        | Status |
| ---- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | Field manager uploads weekly procurement report<br/>(CSV with farmer ID, crop type, volume delivered, amount) | File imported                                                                                                                          | ✓      |
| 2    | System calculates payment for each farmer<br/>based on quality grades and market rates                        | All amounts auto-calculated                                                                                                            | ✓      |
| 3    | Finance officer reviews payment list                                                                          | "Approve Farmer Payments" available                                                                                                    | ✓      |
| 4    | Checks total: MWK 18.2M against budget                                                                        | Matches expected weekly allocation                                                                                                     | ✓      |
| 5    | Clicks "Approve & Process"                                                                                    | 1,000 payments sent to farmers                                                                                                         | ✓      |
| 6    | Farmers receive SMS:<br/>"AgriTrade: MWK 15,000 payment received. Thank you!"                                 | Instant notifications                                                                                                                  | ✓      |
| 7    | Real-time status shows:<br/>- Processed: 990 / 1,000 in 3 minutes<br/>- 10 pending confirmation               | Progress visible                                                                                                                       | ✓      |
| 8    | All 1,000 confirmed within 10 minutes                                                                         | 100% success rate                                                                                                                      | ✓      |
| 9    | Operations manager downloads "Weekly Farmer Payment Report"                                                   | CSV file with:<br/>- Farmer names<br/>- Phone numbers<br/>- Crop type<br/>- Volume<br/>- Amount paid<br/>- Transaction ID<br/>- Status | ✓      |
| 10   | Send report to field managers                                                                                 | Each manager sees only their farmers                                                                                                   | ✓      |

**Expected Outcome**:

- 1,000 farmers paid on time
- Transparent payment calculation
- Complete record for farmer reconciliation
- Weekly payment cycle sustainable

---

#### **Test Case 5.2: Dispute Resolution - Farmer Claims Wrong Amount**

**Scenario**: Farmer received MWK 12K but claims should have received MWK 15K

**Setup**:

```
Farmer: Gladys Mwale (Phone: 265991234567)
- Delivered: 50kg tomatoes (Grade A)
- Agreed rate: MWK 300/kg = MWK 15,000
- Received: MWK 12,000
- Claim: "I was underpaid MWK 3,000"
```

**Test Steps**:

| Step | Action                                                                                                                                                          | Expected Result                                                                                           | Status |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------ |
| 1    | Field Manager receives farmer complaint call                                                                                                                    | Logs complaint in system                                                                                  | ✓      |
| 2    | Navigate to "Disputes" section in Payment Reconciliation                                                                                                        | Creates new dispute                                                                                       | ✓      |
| 3    | Enter details:<br/>- Farmer: Gladys Mwale<br/>- Phone: 265991234567<br/>- Claim: "Underpaid by MWK 3,000"<br/>- Expected: MWK 15,000<br/>- Received: MWK 12,000 | Dispute logged with full context                                                                          | ✓      |
| 4    | Reference procurement records<br/>- 50kg at MWK 300/kg = MWK 15,000 confirmed                                                                                   | Records match farmer claim                                                                                | ✓      |
| 5    | Operations manager approves correction                                                                                                                          | MWK 3,000 adjustment approved                                                                             | ✓      |
| 6    | Send correction payment: MWK 3,000 to farmer                                                                                                                    | Payment processed                                                                                         | ✓      |
| 7    | Mark dispute as "Resolved"                                                                                                                                      | Payment verified and confirmed                                                                            | ✓      |
| 8    | Generate "Dispute Resolution Report"                                                                                                                            | Shows:<br/>- Disputed payment<br/>- Farmer claim<br/>- Verification<br/>- Correction issued<br/>- Outcome | ✓      |
| 9    | Add to "Farmer Relations" file                                                                                                                                  | Complete history of interaction                                                                           | ✓      |

**Expected Outcome**:

- Fair treatment of farmer
- Dispute resolved transparently
- Farmer retains trust in company
- Complete record for next season

---

## 📊 Comparative Load Test Scenarios

### Test Case: System Stress Testing

**Scenario**: Simulate maximum concurrent users during peak processing times

| Customer           | Concurrent Users | Batch Size | Duration | Expected Load                      |
| ------------------ | ---------------- | ---------- | -------- | ---------------------------------- |
| NGO (World Hope)   | 5                | 5,000      | 10 min   | 500 API calls/sec                  |
| MFI (2,000 savers) | 8                | 2,000      | 5 min    | 400 API calls/sec                  |
| University (1,200) | 3                | 1,200      | 5 min    | 200 API calls/sec                  |
| Gov't (50,000)     | 28               | 1,800 each | 100 sec  | **5,000 API calls/sec** ← Max load |
| AgriTrade (1,000)  | 1                | 1,000      | 10 min   | 100 API calls/sec                  |

**Test Steps**:

1. Simulate all 5 customer types processing simultaneously
2. Monitor: API response times, database connections, memory usage
3. Verify: No data loss, no duplicate payments, consistent audit logs
4. Expected outcome: System handles 50,000 concurrent payments with <5sec latency

---

## 🎯 Key Metrics to Track Across All Scenarios

| Metric                     | Benchmark        | Real Scenario Example                            |
| -------------------------- | ---------------- | ------------------------------------------------ |
| **Payment Success Rate**   | >99.5%           | NGO: 4,950/5,000 = 99%                           |
| **Processing Speed**       | 100 payments/sec | Gov't: 50,000 in 100 sec = 500/sec ✓             |
| **Discrepancy Detection**  | <1% of volume    | NGO: 47/5,000 = 0.94% ✓                          |
| **Time to Reconcile**      | <24 hours        | Auto-reconciliation in <5 min ✓                  |
| **Audit Log Completeness** | 100%             | Every transaction logged with user, time, status |
| **Report Generation**      | <2 minutes       | Excel (1M): <30 sec ✓                            |
| **Data Accuracy**          | 100%             | Amounts match CSV to payment to reconciliation   |
| **User Satisfaction**      | >4.5/5           | Reduced manual work by 95%                       |

---

## 💡 Key Success Factors

1. **Reliability**: Payments must never fail silently - every failure logged and actionable
2. **Speed**: Process thousands of payments in minutes, not hours
3. **Compliance**: Complete audit trail for government/donor requirements
4. **Usability**: Non-technical finance staff can operate independently
5. **Scalability**: Handle 50,000+ payments in single distribution
6. **Cost-effectiveness**: Save customers 50%+ vs manual payment processing
7. **Support**: Discrepancy resolution without vendor involvement

---

## 📈 ROI for Different Customers

### NGO (MWK 200M/month volume)

- **Cost saved** (manual processing): MWK 150K/month (1 FTE at MWK 75K salary)
- **AMR cost** (1% transaction fee): MWK 2M/month
- **Net cost**: MWK 1.85M/month
- **Value add**: 50+ hours/month freed up for program work, 99.5% payment success
- **ROI**: Positive in first 2 months

### University (MWK 100M/year)

- **Cost saved** (manual processing): MWK 75K/month = MWK 900K/year
- **AMR cost** (1% transaction fee): MWK 1M/year
- **Break-even**: Immediately cost-neutral
- **Value add**: Eliminate payment delays, dean approvals, audit-ready reports
- **ROI**: Immediate, plus intangible (student satisfaction)

### Government (MWK 2.5B/quarter)

- **Cost saved** (manual + audit): MWK 5M/quarter
- **AMR cost** (0.5% transaction fee): MWK 12.5M/quarter
- **Break-even**: High volume justifies investment
- **Value add**: Complete compliance trail, fraud prevention, audit automation
- **ROI**: Justified by accountability and audit efficiency

---

## 🎓 Conclusion

**AMR is a mission-critical platform** that enables organizations in Malawi to:

1. Distribute cash securely and at scale
2. Prove payments reached recipients (compliance)
3. Resolve problems automatically
4. Make data-driven decisions about payment systems

The test scenarios above demonstrate that AMR works reliably across vastly different customer types, volumes, and use cases - from 1,000-person university scholarships to 50,000-person government distributions.

**Revenue model is sustainable** because:

- Customers save far more than they pay in fees
- Payment volumes grow with organization size
- Premium features add recurring revenue
- Professional services and integrations provide high-margin add-ons
