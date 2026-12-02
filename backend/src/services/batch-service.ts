import prisma from "@/config/db";
import { AppError } from "@/utils/errors";
import {
  normalizePhoneNumber,
  generateReference,
  calculatePercentage,
} from "@/utils/formatting";
import { fraudDetectionService } from "@/services/fraud-detection.service";
import { paymentValidationService } from "@/services/payment-validation.service";
import { auditLogger } from "@/services/audit-logger.service";
import { Decimal } from "@prisma/client/runtime/library";
import { BatchStatus } from "@prisma/client";
import { parse } from "csv-parse/sync";
import fs from "fs";

export interface CreateBatchInput {
  name: string;
  description?: string;
  createdBy: string;
  organizationId: string; // SECURITY: Tie batch to org
}

export interface BatchItemInput {
  phoneNumber: string;
  amount: number;
  reference?: string;
}

export class BatchService {
  /**
   * Create a new batch
   * SECURITY: Batch is tied to the user's organization
   */
  async createBatch(input: CreateBatchInput): Promise<any> {
    const batch = await prisma.batch.create({
      data: {
        name: input.name,
        description: input.description,
        createdBy: input.createdBy,
        organizationId: input.organizationId, // SECURITY: Set org explicitly
        status: "DRAFT",
      },
    });

    // Audit log
    await auditLogger.logBatchCreated(batch.id, input.createdBy, input.name);

    return batch;
  }

  /**
   * Upload and parse CSV file into batch items
   * SECURITY: User must own the batch (same org) to upload
   */
  async uploadBatchFile(
    batchId: string,
    filePath: string,
    fileName: string,
    organizationId: string, // SECURITY: Verify user owns this batch
  ): Promise<{ items: any[]; errors: any[] }> {
    // Check batch exists AND belongs to user's org
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    // SECURITY: Verify org isolation
    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    if (batch.status !== "DRAFT") {
      throw new AppError(
        400,
        "Cannot upload to batch that is not in DRAFT status",
      );
    }

    // Read file
    const fileBuffer = fs.readFileSync(filePath);
    const fileSize = fileBuffer.length;

    // Parse CSV
    let records: any[] = [];
    const errors: any[] = [];

    try {
      records = parse(fileBuffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch (error) {
      throw new AppError(400, "Invalid CSV format");
    }

    if (records.length === 0) {
      throw new AppError(400, "CSV file is empty");
    }

    // Validate and create batch items
    const items: BatchItemInput[] = [];

    records.forEach((record: any, index: number) => {
      // Support both 'phone' and 'phoneNumber' column names for flexibility
      const phoneField = record.phone || record.phoneNumber;

      // Basic validation
      if (!phoneField || !record.amount) {
        errors.push({
          row: index + 2,
          error: "Missing required field: phone (or phoneNumber) and amount",
        });
        return;
      }

      try {
        const amount = parseFloat(record.amount);

        // Use PaymentValidationService for comprehensive validation
        const amountError = paymentValidationService.validateAmount(amount);
        if (amountError) {
          errors.push({
            row: index + 2,
            error: amountError.message,
          });
          return;
        }

        const phoneError =
          paymentValidationService.validatePhoneNumber(phoneField);
        if (phoneError) {
          errors.push({
            row: index + 2,
            error: phoneError.message,
          });
          return;
        }

        items.push({
          phoneNumber: normalizePhoneNumber(phoneField),
          amount,
          reference: record.reference || `${batchId}-${index}`,
        });
      } catch (error) {
        errors.push({
          row: index + 2,
          error: String(error),
        });
      }
    });

    // Create batch items in database
    const createdItems = await Promise.all(
      items.map((item, index) =>
        prisma.batchItem.create({
          data: {
            batchId,
            phoneNumber: item.phoneNumber,
            amount: new Decimal(item.amount),
            reference: generateReference(batchId, index),
            status: "PENDING",
          },
        }),
      ),
    );

    // Perform fraud detection on batch
    const batchRiskScore =
      await fraudDetectionService.getBatchRiskScore(batchId);
    const shouldReview =
      await fraudDetectionService.shouldFlagBatchForReview(batchId);

    if (shouldReview) {
      // Flag batch for manual review
      await prisma.batch.update({
        where: { id: batchId },
        data: {
          flaggedForReview: true,
          fraudRiskScore: batchRiskScore,
        },
      });

      await auditLogger.log({
        action: "FRAUD_DETECTION_TRIGGERED",
        userId: "system",
        resource: "Batch",
        resourceId: batchId,
        severity: "critical",
        metadata: {
          riskScore: batchRiskScore,
          itemCount: createdItems.length,
        },
      });
    }

    // Update batch
    await prisma.batch.update({
      where: { id: batchId },
      data: {
        fileName,
        fileSize,
        totalCount: createdItems.length,
        status: "UPLOADED",
      },
    });

    return {
      items: createdItems,
      errors,
    };
  }

  /**
   * Get batch by ID with items
   * SECURITY: User can only access batches in their organization
   */
  async getBatchById(batchId: string, organizationId: string): Promise<any> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: {
        items: true,
      },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    // SECURITY: Verify org isolation
    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    return batch;
  }

  /**
   * List all batches with pagination
   * SECURITY: User can only see batches in their organization
   */
  async listBatches(
    organizationId: string, // SECURITY: Filter by org, not user
    status?: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ batches: any[]; total: number; page: number; pages: number }> {
    const where: any = {
      organizationId, // SECURITY: Must match user's org
    };

    if (status) {
      where.status = status;
    }

    const total = await prisma.batch.count({ where });
    const skip = (page - 1) * limit;

    const batches = await prisma.batch.findMany({
      where,
      select: {
        id: true,
        organizationId: true, // SECURITY: Include org for verification
        name: true,
        description: true,
        status: true,
        totalCount: true,
        successCount: true,
        failureCount: true,
        createdAt: true,
        updatedAt: true,
      },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    });

    return {
      batches,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Get batch items with pagination
   * SECURITY: User must own the batch (same org) to view items
   */
  async getBatchItems(
    batchId: string,
    organizationId: string,
    page: number = 1,
    limit: number = 50,
  ): Promise<{ items: any[]; total: number; page: number; pages: number }> {
    // Verify batch exists and belongs to user's org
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

    const total = await prisma.batchItem.count({
      where: { batchId },
    });

    const skip = (page - 1) * limit;

    const items = await prisma.batchItem.findMany({
      where: { batchId },
      skip,
      take: limit,
      orderBy: { createdAt: "asc" },
    });

    return {
      items,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Get batch statistics
   * SECURITY: User must own the batch (same org) to view stats
   */
  async getBatchStats(
    batchId: string,
    organizationId: string,
  ): Promise<any> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    // SECURITY: Verify org isolation
    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    const items = await prisma.batchItem.findMany({
      where: { batchId },
    });

    const successCount = items.filter((i) => i.status === "CONFIRMED").length;
    const failureCount = items.filter((i) => i.status === "FAILED").length;
    const totalAmount = items.reduce((sum, i) => sum + Number(i.amount), 0);

    return {
      id: batch.id,
      name: batch.name,
      status: batch.status,
      totalItems: items.length,
      successCount,
      failureCount,
      pendingCount: items.length - successCount - failureCount,
      successRate: calculatePercentage(successCount, items.length),
      totalAmount,
      createdAt: batch.createdAt,
      processedAt: batch.processedAt,
    };
  }

  /**
   * Delete batch (only in DRAFT status)
   * SECURITY: User must own the batch (same org) to delete
   */
  async deleteBatch(batchId: string, organizationId: string): Promise<void> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    // SECURITY: Verify org isolation
    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    if (batch.status !== "DRAFT") {
      throw new AppError(400, "Can only delete batches in DRAFT status");
    }

    await prisma.batch.delete({
      where: { id: batchId },
    });
  }
  /**
   * Update batch status with transition validation
   * Allowed transitions: DRAFT→UPLOADED, UPLOADED→PENDING_APPROVAL,
   * PENDING_APPROVAL→APPROVED, PENDING_APPROVAL→DRAFT, APPROVED→PROCESSING,
   * PROCESSING→COMPLETED/PARTIAL/FAILED, any→CANCELLED
   */
  async updateBatchStatus(batchId: string, status: BatchStatus): Promise<any> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    const allowedTransitions: Record<string, string[]> = {
      DRAFT: ["UPLOADED", "CANCELLED"],
      UPLOADED: ["PENDING_APPROVAL", "CANCELLED"],
      PENDING_APPROVAL: ["APPROVED", "DRAFT", "CANCELLED"],
      APPROVED: ["PROCESSING", "CANCELLED"],
      PROCESSING: ["COMPLETED", "PARTIAL", "FAILED", "CANCELLED"],
      PARTIAL: ["PROCESSING", "CANCELLED"],
      FAILED: ["PROCESSING", "CANCELLED"],
      COMPLETED: [],
      CANCELLED: [],
    };

    const allowed = allowedTransitions[batch.status] || [];
    if (!allowed.includes(status)) {
      throw new AppError(
        400,
        `Cannot transition from ${batch.status} to ${status}`,
      );
    }

    return await prisma.batch.update({
      where: { id: batchId },
      data: { status },
    });
  }

  /**
   * Submit batch for approval
   * Transitions DRAFT or UPLOADED -> PENDING_APPROVAL
   * SECURITY: User must own the batch (same org)
   */
  async submitForApproval(
    batchId: string,
    organizationId: string,
    userId: string,
  ): Promise<any> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    if (!["DRAFT", "UPLOADED"].includes(batch.status)) {
      throw new AppError(
        400,
        "Batch must be in DRAFT or UPLOADED status to submit for approval",
      );
    }

    return await prisma.batch.update({
      where: { id: batchId },
      data: { status: "PENDING_APPROVAL" },
    });
  }

  /**
   * Approve a batch
   * Transitions PENDING_APPROVAL -> APPROVED
   * SECURITY: User must own the batch (same org), must be different user than creator
   */
  async approveBatch(
    batchId: string,
    organizationId: string,
    userId: string,
    notes?: string,
  ): Promise<any> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    if (batch.status !== "PENDING_APPROVAL") {
      throw new AppError(
        400,
        "Batch must be in PENDING_APPROVAL status to approve",
      );
    }

    // Cannot approve your own batch (maker-checker separation)
    if (batch.createdBy === userId) {
      throw new AppError(
        403,
        "You cannot approve a batch you created. Another user must approve it.",
      );
    }

    // Create approval record and update batch status
    const [approval] = await prisma.$transaction([
      prisma.batchApproval.create({
        data: {
          batchId,
          userId,
          decision: "APPROVED",
          notes,
        },
      }),
      prisma.batch.update({
        where: { id: batchId },
        data: { status: "APPROVED" },
      }),
    ]);

    return approval;
  }

  /**
   * Reject a batch
   * Transitions PENDING_APPROVAL -> DRAFT
   * SECURITY: User must own the batch (same org)
   */
  async rejectBatch(
    batchId: string,
    organizationId: string,
    userId: string,
    notes?: string,
  ): Promise<any> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    if (batch.status !== "PENDING_APPROVAL") {
      throw new AppError(
        400,
        "Batch must be in PENDING_APPROVAL status to reject",
      );
    }

    // Create rejection record and update batch status
    const [approval] = await prisma.$transaction([
      prisma.batchApproval.create({
        data: {
          batchId,
          userId,
          decision: "REJECTED",
          notes,
        },
      }),
      prisma.batch.update({
        where: { id: batchId },
        data: { status: "DRAFT" },
      }),
    ]);

    return approval;
  }

  /**
   * Get approval history for a batch
   * SECURITY: User must own the batch (same org)
   */
  async getApprovalHistory(
    batchId: string,
    organizationId: string,
  ): Promise<any[]> {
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

    return prisma.batchApproval.findMany({
      where: { batchId },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Retry failed items in a PARTIAL or FAILED batch
   * Resets failed items to PENDING status so they can be reprocessed
   * SECURITY: User must own the batch (same org) and be ADMIN/FINANCE
   */
  async retryFailedItems(
    batchId: string,
    organizationId: string,
  ): Promise<{ retriedCount: number }> {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new AppError(404, "Batch not found");
    }

    if (batch.organizationId !== organizationId) {
      throw new AppError(403, "You do not have access to this batch");
    }

    if (!["PARTIAL", "FAILED"].includes(batch.status)) {
      throw new AppError(
        400,
        "Can only retry items in PARTIAL or FAILED batches",
      );
    }

    // Reset all failed items to PENDING
    const result = await prisma.batchItem.updateMany({
      where: {
        batchId,
        status: "FAILED",
      },
      data: {
        status: "PENDING",
        errorMessage: null,
      },
    });

    // Transition batch back to PROCESSING
    await prisma.batch.update({
      where: { id: batchId },
      data: { status: "PROCESSING" },
    });

    return { retriedCount: result.count };
  }
}

export const batchService = new BatchService();
