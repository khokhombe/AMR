/**
 * Statement Import Service
 * Parses provider statement CSV files and stores them for reconciliation matching
 */

import prisma from "@/config/db";
import { AppError } from "@/utils/errors";
import { readFileSync } from "fs";
import { Decimal } from "@prisma/client/runtime/library";

export interface ParsedStatementRow {
  phoneNumber: string;
  phoneNumberNormalized: string;
  amount: number;
  reference: string | null;
  transactionDate: Date;
  status: string;
  provider: string;
  rawRow: Record<string, any>;
}

export interface ImportResult {
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors: { row: number; message: string }[];
  statements: ParsedStatementRow[];
}

function normalizePhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-()+]/g, "");
  if (cleaned.startsWith("265")) cleaned = cleaned.slice(3);
  if (cleaned.startsWith("0")) cleaned = cleaned.slice(1);
  return cleaned;
}

function parseAirtelMoney(rows: string[][]): ParsedStatementRow[] {
  return rows.map((cols, idx) => {
    const dateStr = cols[0]?.trim() || "";
    const phone = cols[1]?.trim() || "";
    const amount = parseFloat(cols[2]?.replace(/[,\s]/g, "").trim() || "0");
    const reference = cols[3]?.trim() || null;
    const statusStr = cols[4]?.trim()?.toUpperCase() || "SUCCESS";

    const transactionDate = new Date(dateStr);
    if (isNaN(transactionDate.getTime())) {
      throw new Error(`Invalid date on row ${idx + 2}: "${dateStr}"`);
    }
    if (isNaN(amount)) {
      throw new Error(`Invalid amount on row ${idx + 2}: "${cols[2]}"`);
    }

    return {
      phoneNumber: phone,
      phoneNumberNormalized: normalizePhone(phone),
      amount,
      reference,
      transactionDate,
      status: statusStr.includes("SUCCESS") || statusStr.includes("COMPLETED")
        ? "SUCCESS"
        : statusStr.includes("FAIL")
          ? "FAILED"
          : "PENDING",
      provider: "AIRTEL",
      rawRow: {
        Date: cols[0],
        Phone: cols[1],
        Amount: cols[2],
        Reference: cols[3],
        Status: cols[4],
      },
    };
  });
}

function parseGeneric(rows: string[][]): ParsedStatementRow[] {
  return rows.map((cols, idx) => {
    const dateStr = cols[0]?.trim() || "";
    const phone = cols[1]?.trim() || "";
    const amount = parseFloat(cols[2]?.replace(/[,\s]/g, "").trim() || "0");
    const reference = cols[3]?.trim() || null;
    const statusStr = cols[4]?.trim()?.toUpperCase() || "SUCCESS";

    const transactionDate = new Date(dateStr);
    if (isNaN(transactionDate.getTime())) {
      throw new Error(`Invalid date on row ${idx + 2}: "${dateStr}"`);
    }

    return {
      phoneNumber: phone,
      phoneNumberNormalized: normalizePhone(phone),
      amount: isNaN(amount) ? 0 : amount,
      reference,
      transactionDate,
      status: statusStr.includes("SUCCESS") || statusStr.includes("COMPLETED")
        ? "SUCCESS"
        : statusStr.includes("FAIL")
          ? "FAILED"
          : "PENDING",
      provider: "GENERIC",
      rawRow: {
        Date: cols[0],
        Phone: cols[1],
        Amount: cols[2],
        Reference: cols[3],
        Status: cols[4],
      },
    };
  });
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

class StatementImportService {
  /**
   * Parse a CSV file and return structured statement rows
   */
  async importCSVStatement(filePath: string): Promise<ImportResult> {
    const content = readFileSync(filePath, "utf-8");
    const lines = content.split("\n").filter((l) => l.trim());
    if (lines.length < 2) {
      throw new AppError(400, "CSV file is empty or has no data rows");
    }

    const header = lines[0].toLowerCase();
    const isAirtel =
      header.includes("date") &&
      header.includes("phone") &&
      header.includes("amount");

    const dataLines = lines.slice(1);
    const rows = dataLines.map(splitCsvLine);

    let parsed: ParsedStatementRow[];
    if (isAirtel) {
      parsed = parseAirtelMoney(rows);
    } else {
      parsed = parseGeneric(rows);
    }

    return {
      totalRows: parsed.length,
      validRows: parsed.length,
      errorRows: 0,
      errors: [],
      statements: parsed,
    };
  }

  /**
   * Store parsed statements and auto-match against existing payments
   */
  async storeAndMatch(
    organizationId: string,
    statements: ParsedStatementRow[],
  ): Promise<{
    stored: number;
    matched: number;
    unmatched: number;
  }> {
    let stored = 0;
    let matched = 0;
    let unmatched = 0;

    for (const stmt of statements) {
      const created = await prisma.providerStatement.create({
        data: {
          organizationId,
          provider: stmt.provider,
          phoneNumber: stmt.phoneNumberNormalized,
          amount: new Decimal(stmt.amount),
          reference: stmt.reference,
          transactionDate: stmt.transactionDate,
          status: stmt.status,
          rawCsvRow: stmt.rawRow,
        },
      });

      stored++;

      if (stmt.status !== "SUCCESS") {
        unmatched++;
        continue;
      }

      const payment = await prisma.payment.findFirst({
        where: {
          organizationId,
          phoneNumber: { contains: stmt.phoneNumberNormalized.slice(-9) },
          amount: new Decimal(stmt.amount),
          status: { in: ["CONFIRMED", "SENT", "PENDING"] },
        },
        orderBy: { createdAt: "desc" },
      });

      if (payment) {
        await prisma.providerStatement.update({
          where: { id: created.id },
          data: {
            matchedPaymentId: payment.id,
            matchedAt: new Date(),
          },
        });

        await prisma.payment.update({
          where: { id: payment.id },
          data: { status: "RECONCILED" },
        });

        matched++;
      } else {
        unmatched++;
      }
    }

    return { stored, matched, unmatched };
  }

  /**
   * Manual match: link a statement to a payment
   */
  async manualMatch(
    statementId: string,
    paymentId: string,
    organizationId: string,
  ): Promise<void> {
    const statement = await prisma.providerStatement.findUnique({
      where: { id: statementId },
    });

    if (!statement || statement.organizationId !== organizationId) {
      throw new AppError(404, "Statement not found");
    }

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment || payment.organizationId !== organizationId) {
      throw new AppError(404, "Payment not found");
    }

    await prisma.providerStatement.update({
      where: { id: statementId },
      data: {
        matchedPaymentId: paymentId,
        matchedAt: new Date(),
      },
    });

    await prisma.payment.update({
      where: { id: paymentId },
      data: { status: "RECONCILED" },
    });
  }

  /**
   * Get unmatched items (discrepancies) from provider statements
   */
  async getDiscrepancies(
    organizationId: string,
    page: number = 1,
    limit: number = 50,
  ): Promise<{
    discrepancies: any[];
    total: number;
    page: number;
    pages: number;
  }> {
    const where = {
      organizationId,
      matchedPaymentId: null,
      status: "SUCCESS" as const,
    };

    const total = await prisma.providerStatement.count({ where });
    const skip = (page - 1) * limit;

    const discrepancies = await prisma.providerStatement.findMany({
      where,
      orderBy: { transactionDate: "desc" },
      skip,
      take: limit,
    });

    return {
      discrepancies,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Get reconciliation summary stats
   */
  async getStats(organizationId: string): Promise<{
    totalStatements: number;
    matched: number;
    unmatched: number;
    totalAmount: number;
    matchedAmount: number;
  }> {
    const totalStatements = await prisma.providerStatement.count({
      where: { organizationId },
    });

    const matched = await prisma.providerStatement.count({
      where: { organizationId, matchedPaymentId: { not: null } },
    });

    const unmatched = await prisma.providerStatement.count({
      where: { organizationId, matchedPaymentId: null, status: "SUCCESS" },
    });

    const amountAgg = await prisma.providerStatement.aggregate({
      where: { organizationId },
      _sum: { amount: true },
    });

    const matchedAmountAgg = await prisma.providerStatement.aggregate({
      where: { organizationId, matchedPaymentId: { not: null } },
      _sum: { amount: true },
    });

    return {
      totalStatements,
      matched,
      unmatched,
      totalAmount: Number(amountAgg._sum.amount || 0),
      matchedAmount: Number(matchedAmountAgg._sum.amount || 0),
    };
  }
}

export const statementImportService = new StatementImportService();
