import { Request, Response } from "express";
import { paymentService } from "@/services/payment-service";
import { asyncHandler } from "@/utils/errors";

export class PaymentController {
  /**
   * Process batch payments
   * POST /api/payments/process-batch/:batchId
   * SECURITY: User can only process batches in their organization
   */
  processBatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { batchId } = req.params;
    const organizationId = authReq.organizationId;

    const result = await paymentService.processBatch(batchId, organizationId);

    res.status(200).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Get batch payments
   * GET /api/payments/batch/:batchId
   * SECURITY: User can only view payments from batches in their organization
   */
  getBatchPayments = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { batchId } = req.params;
    const organizationId = authReq.organizationId;
    const { page = "1", limit = "50" } = req.query;

    const result = await paymentService.getBatchPayments(
      batchId,
      organizationId,
      parseInt(page as string),
      parseInt(limit as string),
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Confirm payment
   * POST /api/payments/:id/confirm
   * SECURITY: User can only confirm payments in their organization
   */
  confirmPayment = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    const payment = await paymentService.confirmPayment(id, organizationId);

    res.status(200).json({
      status: "success",
      data: { payment },
    });
  });

  /**
   * Get payment by ID
   * GET /api/payments/:id
   * SECURITY: User can only view payments in their organization
   */
  getPayment = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    const payment = await paymentService.getPayment(id, organizationId);

    res.status(200).json({
      status: "success",
      data: { payment },
    });
  });

  /**
   * Retry SMS for payment
   * POST /api/payments/:id/retry-sms
   * SECURITY: User can only retry SMS for payments in their organization
   */
  retrySMS = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    const result = await paymentService.retrySMS(id, organizationId);

    res.status(200).json({
      status: "success",
      data: result,
    });
  });
}

export const paymentController = new PaymentController();
