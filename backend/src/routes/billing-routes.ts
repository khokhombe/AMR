import { Router, Response } from "express";
import { authenticate, authorize, AuthRequest } from "@/middleware/auth";
import { asyncHandler } from "@/utils/errors";
import { BillingService } from "@/services/billing-service";

const router = Router();

/**
 * GET /api/billing/invoices
 * Get user's invoices
 */
router.get(
  "/invoices",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const limit = parseInt(req.query.limit as string) || 50;
    const invoices = await BillingService.getInvoices(organizationId, limit);
    res.json({
      success: true,
      data: {
        invoices: invoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          amount: inv.amount.toNumber(),
          currency: inv.currency,
          status: inv.status,
          dueDate: inv.dueDate,
          paidAt: inv.paidAt,
          createdAt: inv.createdAt,
          description: inv.description,
        })),
      },
    });
  }),
);

/**
 * GET /api/billing/invoices/:invoiceId
 * Get invoice details
 */
router.get(
  "/invoices/:invoiceId",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { invoiceId } = req.params;
    const invoice = await BillingService.getInvoiceDetails(invoiceId);

    // Verify the invoice belongs to the user's organization
    if (invoice.organizationId !== req.organizationId) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }

    res.json({
      success: true,
      data: {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.amount.toNumber(),
        currency: invoice.currency,
        status: invoice.status,
        description: invoice.description,
        itemizedCharges: invoice.itemizedCharges,
        dueDate: invoice.dueDate,
        paidAt: invoice.paidAt,
        createdAt: invoice.createdAt,
        organization: invoice.organization,
      },
    });
  }),
);

/**
 * GET /api/billing/current
 * Get current billing summary
 */
router.get(
  "/current",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const summary = await BillingService.getBillingSummary(organizationId);
    res.json({ success: true, data: summary });
  }),
);

/**
 * GET /api/billing/cost-breakdown
 * Get cost breakdown for organization
 */
router.get(
  "/cost-breakdown",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const breakdown = await BillingService.getCostBreakdown(organizationId);
    res.json({ success: true, data: breakdown });
  }),
);

/**
 * POST /api/billing/invoices/generate
 * Generate monthly invoice (admin only)
 */
router.post(
  "/invoices/generate",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const invoice = await BillingService.generateMonthlyInvoice(organizationId);
    if (!invoice) {
      return res.json({
        success: true,
        data: { message: "FREE plan - no invoice generated", invoice: null },
      });
    }
    res.json({ success: true, data: { invoice } });
  }),
);

/**
 * POST /api/billing/invoices/:invoiceId/send
 * Send invoice email (admin only)
 */
router.post(
  "/invoices/:invoiceId/send",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { invoiceId } = req.params;
    const invoice = await BillingService.getInvoiceDetails(invoiceId);

    if (invoice.organizationId !== req.organizationId) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }

    const updated = await BillingService.sendInvoice(invoiceId);
    res.json({ success: true, data: { invoice: updated } });
  }),
);

/**
 * POST /api/billing/invoices/:invoiceId/pay
 * Record payment for invoice (admin only)
 */
router.post(
  "/invoices/:invoiceId/pay",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { invoiceId } = req.params;
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, error: "Valid payment amount is required" });
    }

    const invoice = await BillingService.getInvoiceDetails(invoiceId);

    if (invoice.organizationId !== req.organizationId) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }

    const { Decimal } = require("@prisma/client/runtime/library");
    const updated = await BillingService.recordPayment(invoiceId, new Decimal(amount));
    res.json({ success: true, data: { invoice: updated } });
  }),
);

/**
 * POST /api/billing/generate-all-invoices
 * Generate invoices for all organizations (super admin only, called by cron)
 */
router.post(
  "/generate-all-invoices",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const results = await BillingService.generateAllMonthlyInvoices();
    res.json({ success: true, data: { results } });
  }),
);

export default router;
