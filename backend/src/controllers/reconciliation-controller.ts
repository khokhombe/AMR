import { Request, Response } from "express";
import { reconciliationService } from "@/services/reconciliation-service";
import { statementImportService } from "@/services/statement-import.service";
import { asyncHandler } from "@/utils/errors";
import multer from "multer";

const upload = multer({
  dest: "./uploads/",
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "text/csv" || file.originalname.endsWith(".csv")) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are allowed"));
    }
  },
  limits: { fileSize: 10485760 }, // 10MB
});

export class ReconciliationController {
  /**
   * Reconcile batch
   * POST /api/reconciliation/reconcile-batch/:batchId
   * SECURITY: User can only reconcile batches in their organization
   */
  reconcileBatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { batchId } = req.params;
    const organizationId = authReq.organizationId;

    const result = await reconciliationService.reconcileBatch(
      batchId,
      organizationId,
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Get reconciliation details
   * GET /api/reconciliation/batch/:batchId
   * SECURITY: User can only view reconciliation for batches in their organization
   */
  getReconciliationDetails = asyncHandler(
    async (req: Request, res: Response) => {
      const authReq = req as any;
      const { batchId } = req.params;
      const organizationId = authReq.organizationId;

      const result =
        await reconciliationService.getReconciliationDetails(
          batchId,
          organizationId,
        );

      res.status(200).json({
        status: "success",
        data: result,
      });
    },
  );

  /**
   * Get unresolved discrepancies
   * GET /api/reconciliation/discrepancies
   * SECURITY: User can only view discrepancies from batches in their organization
   */
  getUnresolvedDiscrepancies = asyncHandler(
    async (req: Request, res: Response) => {
      const authReq = req as any;
      const organizationId = authReq.organizationId;
      const { batchId, page = "1", limit = "50" } = req.query;

      const result = await reconciliationService.getUnresolvedDiscrepancies(
        organizationId,
        batchId as string,
        parseInt(page as string),
        parseInt(limit as string),
      );

      res.status(200).json({
        status: "success",
        data: result,
      });
    },
  );

  /**
   * Resolve discrepancy
   * POST /api/reconciliation/:id/resolve
   * SECURITY: User can only resolve discrepancies from batches in their organization
   */
  resolveDiscrepancy = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const { notes } = req.body;
    const organizationId = authReq.organizationId;

    const record = await reconciliationService.resolveDiscrepancy(
      id,
      notes,
      organizationId,
    );

    res.status(200).json({
      status: "success",
      data: { record },
    });
  });

  /**
   * Import statement CSV (org-scoped, no batchId required)
   * POST /api/reconciliation/import-statement
   * SECURITY: ADMIN/FINANCE only
   */
  importStatement = [
    upload.single("file"),
    asyncHandler(async (req: Request, res: Response) => {
      const authReq = req as any;
      const organizationId = authReq.organizationId;

      if (!req.file) {
        return res.status(400).json({
          status: "error",
          message: "No file provided",
        });
      }

      const parsed = await statementImportService.importCSVStatement(
        req.file.path,
      );

      const result = await statementImportService.storeAndMatch(
        organizationId,
        parsed.statements,
      );

      res.status(200).json({
        status: "success",
        data: {
          message: "Statement imported and matched",
          ...result,
        },
      });
    }),
  ];

  /**
   * Legacy batch-specific statement import
   * POST /api/reconciliation/import-statement/:batchId
   * SECURITY: ADMIN/FINANCE only
   */
  importStatementLegacy = [
    upload.single("file"),
    asyncHandler(async (req: Request, res: Response) => {
      const authReq = req as any;
      const organizationId = authReq.organizationId;

      if (!req.file) {
        return res.status(400).json({
          status: "error",
          message: "No file provided",
        });
      }

      const parsed = await statementImportService.importCSVStatement(
        req.file.path,
      );

      const result = await statementImportService.storeAndMatch(
        organizationId,
        parsed.statements,
      );

      res.status(200).json({
        status: "success",
        data: {
          totalRows: parsed.totalRows,
          validRows: parsed.validRows,
          errorRows: parsed.errorRows,
          errors: parsed.errors,
          ...result,
        },
      });
    }),
  ];

  /**
   * Manual match: link a provider statement to a payment
   * POST /api/reconciliation/match/:statementId
   * SECURITY: ADMIN/FINANCE only
   */
  manualMatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { statementId } = req.params;
    const { paymentId } = req.body;
    const organizationId = authReq.organizationId;

    if (!paymentId) {
      return res.status(400).json({
        status: "error",
        message: "paymentId is required",
      });
    }

    await statementImportService.manualMatch(
      statementId,
      paymentId,
      organizationId,
    );

    res.status(200).json({
      status: "success",
      data: { message: "Statement matched to payment" },
    });
  });

  /**
   * Get reconciliation summary stats
   * GET /api/reconciliation/stats
   */
  getReconciliationStats = asyncHandler(
    async (req: Request, res: Response) => {
      const authReq = req as any;
      const organizationId = authReq.organizationId;

      const stats = await statementImportService.getStats(organizationId);

      res.status(200).json({
        status: "success",
        data: stats,
      });
    },
  );

  /**
   * Auto-resolve minor discrepancies (within provider fee tolerance)
   * POST /api/reconciliation/auto-resolve/:batchId
   * SECURITY: ADMIN/FINANCE only
   */
  autoResolveMinorDiscrepancies = asyncHandler(
    async (req: Request, res: Response) => {
      const authReq = req as any;
      const { batchId } = req.params;
      const organizationId = authReq.organizationId;

      const result = await reconciliationService.autoResolveMinorDiscrepancies(
        batchId,
        organizationId,
      );

      res.status(200).json({
        status: "success",
        data: result,
      });
    },
  );
}

export const reconciliationController = new ReconciliationController();
