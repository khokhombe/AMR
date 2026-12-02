import prisma from "@/config/db";
import { AppError } from "@/utils/errors";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import { calculatePercentage, formatCurrency } from "@/utils/formatting";

export class ReportService {
  /**
   * SECURITY: Verify batch belongs to user's org
   */
  private async verifyBatchOrg(batchId: string, organizationId: string) {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      select: { organizationId: true },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    return batch;
  }

  /**
   * Generate Excel report for batch
   * SECURITY: User must own the batch (same org)
   */
  async generateExcelReport(batchId: string, organizationId: string): Promise<string> {
    await this.verifyBatchOrg(batchId, organizationId);

    // Get batch with items and payments
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: {
        items: {
          include: { payment: true },
        },
      },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Batch Report");

    // Set column widths
    worksheet.columns = [
      { header: "Reference", key: "reference", width: 20 },
      { header: "Phone Number", key: "phoneNumber", width: 15 },
      { header: "Amount (MWK)", key: "amount", width: 15 },
      { header: "Status", key: "status", width: 12 },
      { header: "Transaction ID", key: "transactionId", width: 25 },
      { header: "Sent At", key: "sentAt", width: 20 },
      { header: "Error", key: "errorMessage", width: 20 },
    ];

    // Add summary row
    worksheet.addRow({
      reference: `Batch: ${batch.name}`,
    });
    worksheet.addRow({
      reference: `Total Items: ${batch.totalCount}`,
    });
    worksheet.addRow({
      reference: `Success: ${batch.successCount}`,
    });
    worksheet.addRow({
      reference: `Failed: ${batch.failureCount}`,
    });
    worksheet.addRow({});

    // Style header row
    worksheet.getRow(6).font = { bold: true };

    // Add data rows
    batch.items.forEach((item, index) => {
      const payment = item.payment;
      worksheet.addRow({
        reference: item.reference,
        phoneNumber: item.phoneNumber,
        amount: Number(item.amount),
        status: item.status,
        transactionId: payment?.transactionId || "",
        sentAt: payment?.sentAt ? new Date(payment.sentAt).toISOString() : "",
        errorMessage: item.errorMessage || "",
      });
    });

    // Save file
    const fileName = `batch_${batchId}_${Date.now()}.xlsx`;
    const filePath = path.join("./uploads", fileName);

    await workbook.xlsx.writeFile(filePath);

    // Update batch report
    await prisma.report.upsert({
      where: { batchId },
      create: {
        batchId,
        totalItems: batch.totalCount,
        successCount: batch.successCount,
        failureCount: batch.failureCount,
        successRate: calculatePercentage(batch.successCount, batch.totalCount),
        totalAmount: batch.items.reduce((sum, i) => sum + Number(i.amount), 0),
        matchedCount: 0,
        unmatchedCount: 0,
        discrepancies: 0,
        excelPath: filePath,
      },
      update: {
        excelPath: filePath,
      },
    });

    return filePath;
  }

  /**
   * Generate PDF report for batch
   * SECURITY: User must own the batch (same org)
   */
  async generatePdfReport(batchId: string, organizationId: string): Promise<string> {
    await this.verifyBatchOrg(batchId, organizationId);

    // Get batch with items and payments
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: {
        items: {
          include: { payment: true },
        },
      },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    const doc = new PDFDocument();
    const fileName = `batch_${batchId}_${Date.now()}.pdf`;
    const filePath = path.join("./uploads", fileName);

    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Title
    doc
      .fontSize(20)
      .text("Mobile Money Reconciliation Report", { align: "center" });
    doc.fontSize(12).text(`Batch: ${batch.name}`, { align: "center" });
    doc.text(`Generated: ${new Date().toISOString()}`, { align: "center" });

    doc.moveDown();

    // Summary section
    doc.fontSize(14).text("Summary", { underline: true });
    doc.fontSize(11);
    doc.text(`Total Items: ${batch.totalCount}`);
    doc.text(`Success: ${batch.successCount}`);
    doc.text(`Failed: ${batch.failureCount}`);
    doc.text(
      `Success Rate: ${calculatePercentage(batch.successCount, batch.totalCount)}%`,
    );
    doc.text(
      `Total Amount: ${formatCurrency(batch.items.reduce((sum, i) => sum + Number(i.amount), 0))}`,
    );

    doc.moveDown();

    // Details section
    doc.fontSize(14).text("Payment Details", { underline: true });
    doc.fontSize(10);

    // Table header
    const tableTop = doc.y;
    const col1 = 50;
    const col2 = 150;
    const col3 = 250;
    const col4 = 350;
    const col5 = 450;

    doc.font("Helvetica-Bold");
    doc.text("Reference", col1, tableTop);
    doc.text("Phone", col2, tableTop);
    doc.text("Amount", col3, tableTop);
    doc.text("Status", col4, tableTop);
    doc.text("Transaction ID", col5, tableTop);

    doc
      .moveTo(50, tableTop + 15)
      .lineTo(550, tableTop + 15)
      .stroke();
    doc.font("Helvetica");

    let yPosition = tableTop + 25;

    // Add rows
    batch.items.forEach((item) => {
      const payment = item.payment;
      doc.text(item.reference, col1, yPosition);
      doc.text(item.phoneNumber, col2, yPosition);
      doc.text(Number(item.amount).toFixed(2), col3, yPosition);
      doc.text(item.status, col4, yPosition);
      doc.text(payment?.transactionId || "N/A", col5, yPosition, { width: 80 });
      yPosition += 15;

      if (yPosition > 700) {
        doc.addPage();
        yPosition = 50;
      }
    });

    doc.end();

    return new Promise((resolve, reject) => {
      stream.on("finish", async () => {
        // Update batch report
        await prisma.report.upsert({
          where: { batchId },
          create: {
            batchId,
            totalItems: batch.totalCount,
            successCount: batch.successCount,
            failureCount: batch.failureCount,
            successRate: calculatePercentage(
              batch.successCount,
              batch.totalCount,
            ),
            totalAmount: batch.items.reduce(
              (sum, i) => sum + Number(i.amount),
              0,
            ),
            matchedCount: 0,
            unmatchedCount: 0,
            discrepancies: 0,
            pdfPath: filePath,
          },
          update: {
            pdfPath: filePath,
          },
        });

        resolve(filePath);
      });

      stream.on("error", reject);
    });
  }

  /**
   * Get report for batch
   * SECURITY: User must own the batch (same org)
   */
  async getReport(batchId: string, organizationId: string): Promise<any> {
    await this.verifyBatchOrg(batchId, organizationId);

    const report = await prisma.report.findUnique({
      where: { batchId },
    });

    if (!report) {
      throw new AppError(404, "Report not found");
    }

    return report;
  }

  /**
   * Delete report files
   * SECURITY: User must own the batch (same org)
   */
  async deleteReport(batchId: string, organizationId: string): Promise<void> {
    await this.verifyBatchOrg(batchId, organizationId);

    const report = await prisma.report.findUnique({
      where: { batchId },
    });

    if (!report) {
      return;
    }

    // Delete files
    if (report.excelPath && fs.existsSync(report.excelPath)) {
      fs.unlinkSync(report.excelPath);
    }

    if (report.pdfPath && fs.existsSync(report.pdfPath)) {
      fs.unlinkSync(report.pdfPath);
    }

    // Delete report record
    await prisma.report.delete({
      where: { batchId },
    });
  }
}

export const reportService = new ReportService();
