import { Request, Response } from "express";
import { batchService } from "@/services/batch-service";
import { asyncHandler } from "@/utils/errors";
import { Errors } from "@/utils/error-handler";
import multer from "multer";
import path from "path";

// Configure multer for file uploads
const upload = multer({
  dest: "./uploads/",
  fileFilter: (req, file, cb) => {
    // Accept CSV files by extension and MIME type
    const ext = path.extname(file.originalname).toLowerCase();
    const isCsv =
      ext === ".csv" ||
      file.mimetype === "text/csv" ||
      file.mimetype === "application/csv";

    if (isCsv) {
      cb(null, true);
    } else {
      cb(Errors.invalidFileFormat("Only CSV files are allowed"));
    }
  },
  limits: { fileSize: 10485760 }, // 10MB
});

export class BatchController {
  /**
   * Create new batch
   * POST /api/batches
   * RBAC: ADMIN and FINANCE can create batches
   */
  createBatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const userId = authReq.userId;
    const organizationId = authReq.organizationId;
    const { name, description } = req.body;

    // RBAC: Only ADMIN and FINANCE can create batches
    if (!["ADMIN", "FINANCE"].includes(authReq.userRole)) {
      throw Errors.unauthorized(
        "Only Finance managers and Admins can create batches",
      );
    }

    if (!name) {
      throw Errors.validationFailed("name", "Batch name is required");
    }

    const batch = await batchService.createBatch({
      name,
      description,
      createdBy: userId,
      organizationId, // SECURITY: Tie batch to user's org
    });

    res.status(201).json({
      status: "success",
      data: { batch },
    });
  });

  /**
   * Upload CSV file to batch
   * POST /api/batches/:id/upload
   * SECURITY: User can only upload to batches in their organization
   */
  uploadFile = [
    upload.single("file"),
    asyncHandler(async (req: Request, res: Response) => {
      const authReq = req as any;
      const { id } = req.params;
      const organizationId = authReq.organizationId;

      if (!req.file) {
        throw Errors.validationFailed("file", "No file provided");
      }

      const result = await batchService.uploadBatchFile(
        id,
        req.file.path,
        req.file.originalname,
        organizationId, // SECURITY: Pass org for verification
      );

      res.status(200).json({
        status: "success",
        data: result,
      });
    }),
  ];

  /**
   * Get batch by ID
   * GET /api/batches/:id
   * SECURITY: User can only access batches in their organization
   */
  getBatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    const batch = await batchService.getBatchById(id, organizationId);

    res.status(200).json({
      status: "success",
      data: { batch },
    });
  });

  /**
   * List all batches
   * GET /api/batches
   * SECURITY: User can only see batches in their organization
   */
  listBatches = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { status, page = "1", limit = "20" } = req.query;
    const organizationId = authReq.organizationId;

    const result = await batchService.listBatches(
      organizationId, // SECURITY: Filter by org
      status as string,
      parseInt(page as string),
      parseInt(limit as string),
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Get batch items
   * GET /api/batches/:id/items
   * SECURITY: User can only access items from batches in their organization
   */
  getBatchItems = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;
    const { page = "1", limit = "50" } = req.query;

    const result = await batchService.getBatchItems(
      id,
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
   * Get batch statistics
   * GET /api/batches/:id/stats
   * SECURITY: User can only view stats for batches in their organization
   */
  getBatchStats = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    const stats = await batchService.getBatchStats(id, organizationId);

    res.status(200).json({
      status: "success",
      data: { stats },
    });
  });

  /**
   * Delete batch
   * DELETE /api/batches/:id
   * SECURITY: User can only delete batches in their organization
   */
  deleteBatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    await batchService.deleteBatch(id, organizationId);

    res.status(204).send();
  });

  /**
   * Submit batch for approval
   * POST /api/batches/:id/submit-for-approval
   * SECURITY: User must own the batch (same org), cannot submit own batch
   */
  submitForApproval = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;
    const userId = authReq.userId;

    const batch = await batchService.submitForApproval(
      id,
      organizationId,
      userId,
    );

    res.status(200).json({
      status: "success",
      data: { batch },
    });
  });

  /**
   * Approve a batch
   * POST /api/batches/:id/approve
   * SECURITY: ADMIN/FINANCE only, must be different user than creator
   */
  approveBatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;
    const userId = authReq.userId;
    const { notes } = req.body;

    const approval = await batchService.approveBatch(
      id,
      organizationId,
      userId,
      notes,
    );

    res.status(200).json({
      status: "success",
      data: { approval },
    });
  });

  /**
   * Reject a batch
   * POST /api/batches/:id/reject
   * SECURITY: ADMIN/FINANCE only
   */
  rejectBatch = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;
    const userId = authReq.userId;
    const { notes } = req.body;

    const approval = await batchService.rejectBatch(
      id,
      organizationId,
      userId,
      notes,
    );

    res.status(200).json({
      status: "success",
      data: { approval },
    });
  });

  /**
   * Get approval history for a batch
   * GET /api/batches/:id/approvals
   * SECURITY: User must own the batch (same org)
   */
  getApprovalHistory = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    const approvals = await batchService.getApprovalHistory(
      id,
      organizationId,
    );

    res.status(200).json({
      status: "success",
      data: { approvals },
    });
  });

  retryFailedItems = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { id } = req.params;
    const organizationId = authReq.organizationId;

    const result = await batchService.retryFailedItems(id, organizationId);

    res.status(200).json({
      status: "success",
      data: result,
    });
  });
}

export const batchController = new BatchController();
