/**
 * Reconciliation service - Enhanced for production
 * Handles payment status verification and reconciliation
 */

import db from "@/config/db";
import { PaymentStatus } from "@prisma/client";

export interface ReconciliationStatus {
  paymentId: string;
  batchItemId: string;
  status: "MATCHED" | "UNMATCHED" | "DISCREPANCY" | "PENDING";
  intendedAmount: number;
  actualAmount?: number;
  discrepancy?: number;
  notes?: string;
  lastChecked: Date;
  attempts: number;
}

export interface ReconciliationResult {
  matchedCount: number;
  unmatchedCount: number;
  discrepancyCount: number;
  totalPayments: number;
  matchRate: number; // percentage
  reconciliationSummary: ReconciliationStatus[];
}

class ReconciliationService {
  /**
   * Reconcile a single payment
   * Checks provider status and updates local record
   */
  async reconcilePayment(paymentId: string): Promise<ReconciliationStatus> {
    const payment = await db.payment.findUnique({
      where: { id: paymentId },
      include: { batchItem: true, provider: true },
    });

    if (!payment) {
      throw new Error(`Payment ${paymentId} not found`);
    }

    const intendedAmount = payment.amount.toNumber();
    let status: "MATCHED" | "UNMATCHED" | "DISCREPANCY" | "PENDING" = "PENDING";
    let actualAmount: number | undefined;
    let discrepancy: number | undefined;
    let notes: string | undefined;

    // Determine reconciliation status based on payment status
    if (payment.status === "CONFIRMED") {
      // Payment confirmed - check if amount matches
      if (payment.providerResponse) {
        const providerAmount = (payment.providerResponse as any)?.amount;
        actualAmount = providerAmount
          ? parseFloat(providerAmount)
          : intendedAmount;

        if (actualAmount === intendedAmount) {
          status = "MATCHED";
        } else {
          status = "DISCREPANCY";
          discrepancy = intendedAmount - actualAmount;
          notes = `Provider reported amount ${actualAmount} vs intended ${intendedAmount}`;
        }
      } else {
        status = "MATCHED";
      }
    } else if (payment.status === "FAILED") {
      // Payment failed - no need to reconcile
      status = "UNMATCHED";
      notes = `Payment failed: ${payment.errorMessage}`;
    } else if (payment.status === "SENT") {
      // Payment sent but not confirmed yet
      status = "PENDING";
      notes = "Awaiting confirmation from provider";

      // If sent more than 24 hours ago, flag as concerning
      if (payment.sentAt) {
        const hoursSinceSent =
          (Date.now() - payment.sentAt.getTime()) / (1000 * 60 * 60);
        if (hoursSinceSent > 24) {
          notes += " (No confirmation for >24 hours - requires investigation)";
        }
      }
    } else if (payment.status === "PENDING") {
      // Not yet sent
      status = "PENDING";
      notes = "Payment not yet sent to provider";
    }

    // Update reconciliation record
    const reconciliation = await db.reconciliation.upsert({
      where: { paymentId },
      create: {
        paymentId,
        batchItemId: payment.batchItemId,
        status,
        intendedAmount,
        actualAmount,
        discrepancy,
        discrepancyReason: notes,
        notes,
      },
      update: {
        status,
        actualAmount,
        discrepancy,
        discrepancyReason: notes,
        notes,
      },
    });

    // Update payment status if needed
    if (payment.status === "SENT" && status === "MATCHED") {
      await db.payment.update({
        where: { id: paymentId },
        data: { status: "CONFIRMED", confirmedAt: new Date() },
      });
    }

    return {
      paymentId,
      batchItemId: payment.batchItemId,
      status,
      intendedAmount,
      actualAmount,
      discrepancy,
      notes,
      lastChecked: reconciliation.updatedAt,
      attempts: 1, // Simplified - would track actual retry count
    };
  }

  /**
   * Reconcile entire batch
   */
  async reconcileBatch(batchId: string): Promise<ReconciliationResult> {
    const payments = await db.payment.findMany({
      where: { batchId },
    });

    const reconciliationSummary: ReconciliationStatus[] = [];
    let matchedCount = 0;
    let unmatchedCount = 0;
    let discrepancyCount = 0;

    for (const payment of payments) {
      const result = await this.reconcilePayment(payment.id);
      reconciliationSummary.push(result);

      if (result.status === "MATCHED") matchedCount++;
      else if (result.status === "UNMATCHED") unmatchedCount++;
      else if (result.status === "DISCREPANCY") discrepancyCount++;
    }

    const totalPayments = payments.length;
    const matchRate =
      totalPayments > 0 ? (matchedCount / totalPayments) * 100 : 0;

    // Update batch report
    await db.report.upsert({
      where: { batchId },
      create: {
        batchId,
        totalItems: totalPayments,
        successCount: matchedCount,
        failureCount: unmatchedCount,
        successRate: matchRate,
        totalAmount: payments.reduce((sum, p) => sum + p.amount.toNumber(), 0),
        matchedCount,
        unmatchedCount,
        discrepancies: discrepancyCount,
      },
      update: {
        matchedCount,
        unmatchedCount,
        discrepancies: discrepancyCount,
        successRate: matchRate,
      },
    });

    return {
      matchedCount,
      unmatchedCount,
      discrepancyCount,
      totalPayments,
      matchRate,
      reconciliationSummary,
    };
  }

  /**
   * Get payments requiring manual review
   */
  async getPendingReconciliations(limit: number = 100) {
    return await db.reconciliation.findMany({
      where: {
        status: {
          in: ["DISCREPANCY", "PENDING"],
        },
      },
      include: {
        payment: {
          include: { batchItem: true, provider: true },
        },
      },
      orderBy: { updatedAt: "asc" },
      take: limit,
    });
  }

  /**
   * Mark reconciliation as resolved
   */
  async resolveReconciliation(
    reconciliationId: string,
    resolution: "ACCEPTED" | "REFUND_ISSUED" | "INVESTIGATION_COMPLETE",
    notes?: string,
  ) {
    return await db.reconciliation.update({
      where: { id: reconciliationId },
      data: {
        status: "MATCHED",
        notes: notes || `Resolution: ${resolution}`,
        resolvedAt: new Date(),
      },
    });
  }

  /**
   * Get reconciliation statistics
   */
  async getReconciliationStats(batchId: string) {
    const reconciliations = await db.reconciliation.findMany({
      where: { payment: { batchId } },
    });

    const stats = {
      total: reconciliations.length,
      matched: reconciliations.filter((r) => r.status === "MATCHED").length,
      unmatched: reconciliations.filter((r) => r.status === "UNMATCHED").length,
      discrepancies: reconciliations.filter((r) => r.status === "DISCREPANCY")
        .length,
      pending: reconciliations.filter((r) => r.status === "PENDING").length,
      totalDiscrepancyAmount: reconciliations
        .filter((r) => r.discrepancy)
        .reduce((sum, r) => sum + (r.discrepancy?.toNumber() || 0), 0),
    };

    return stats;
  }

  /**
   * Auto-resolve clear discrepancies
   * Some discrepancies are expected (e.g., provider took fee)
   */
  async autoResolveKnownDiscrepancies(batchId: string) {
    const discrepancies = await db.reconciliation.findMany({
      where: {
        status: "DISCREPANCY",
        payment: { batchId },
      },
      include: { payment: { include: { provider: true } } },
    });

    let resolved = 0;

    for (const disc of discrepancies) {
      if (!disc.discrepancy) continue;

      const discrepancyPercent =
        Math.abs(Number(disc.discrepancy) / Number(disc.intendedAmount)) * 100;

      // Resolve if discrepancy is less than provider's typical fee
      // Most Malawi providers charge 0-2% fees
      if (discrepancyPercent < 3 && Number(disc.discrepancy) < 1000) {
        await this.resolveReconciliation(
          disc.id,
          "ACCEPTED",
          `Auto-resolved: Discrepancy (${discrepancyPercent.toFixed(2)}%) within typical provider fee range`,
        );
        resolved++;
      }
    }

    return { resolved, remaining: discrepancies.length - resolved };
  }
}

export const reconciliationService = new ReconciliationService();
