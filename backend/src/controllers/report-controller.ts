import { Request, Response } from "express";
import { reportService } from "@/services/report-service";
import { asyncHandler } from "@/utils/errors";

export class ReportController {
  /**
   * Generate Excel report
   * POST /api/reports/excel/:batchId
   * SECURITY: User can only generate reports for batches in their organization
   */
  generateExcel = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { batchId } = req.params;
    const organizationId = authReq.organizationId;

    const filePath = await reportService.generateExcelReport(batchId, organizationId);

    res.json({
      status: "success",
      data: { filePath },
    });
  });

  /**
   * Generate PDF report
   * POST /api/reports/pdf/:batchId
   * SECURITY: User can only generate reports for batches in their organization
   */
  generatePdf = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { batchId } = req.params;
    const organizationId = authReq.organizationId;

    const filePath = await reportService.generatePdfReport(batchId, organizationId);

    res.json({
      status: "success",
      data: { filePath },
    });
  });

  /**
   * Get report
   * GET /api/reports/:batchId
   * SECURITY: User can only view reports for batches in their organization
   */
  getReport = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { batchId } = req.params;
    const organizationId = authReq.organizationId;

    const report = await reportService.getReport(batchId, organizationId);

    res.json({
      status: "success",
      data: { report },
    });
  });

  /**
   * Download report file
   * GET /api/reports/:batchId/download/:type
   * SECURITY: User can only download reports for batches in their organization
   */
  downloadReport = asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as any;
    const { batchId, type } = req.params;
    const organizationId = authReq.organizationId;

    const report = await reportService.getReport(batchId, organizationId);

    const filePath = type === "pdf" ? report.pdfPath : report.excelPath;

    if (!filePath) {
      return res.status(404).json({
        status: "error",
        message: `${type.toUpperCase()} report not found`,
      });
    }

    res.download(filePath);
  });
}

export const reportController = new ReportController();
