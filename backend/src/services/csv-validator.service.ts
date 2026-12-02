import { PrismaClient } from "@prisma/client";
import { parse } from "csv-parse/sync";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

/**
 * Smart CSV Validator Service
 * Validates CSV files for payment imports with intelligent error detection
 * and auto-correction suggestions
 */

export interface ValidationError {
  lineNumber: number;
  field: string;
  value: string;
  issue: string;
  suggestion?: string;
  severity: "error" | "warning";
  fixable: boolean;
}

export interface ValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors: ValidationError[];
  warnings: string[];
  statistics: {
    totalAmount: number;
    recipientCount: number;
    batchSize: number;
    estimatedDuration: string;
  };
}

export class CsvValidatorService {
  /**
   * Validate CSV file content
   */
  static async validateCsvFile(
    csvContent: string,
    templateId?: string,
  ): Promise<ValidationResult> {
    try {
      // Parse CSV
      const rows = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
      }) as Record<string, any>[];

      const errors: ValidationError[] = [];
      let validRows = 0;
      let totalAmount = 0;
      const recipients = new Set<string>();

      // Get template if specified
      let template = null;
      if (templateId) {
        template = await prisma.csvTemplate.findUnique({
          where: { id: templateId },
        });
      }

      // Validate each row
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const lineNumber = i + 2; // Account for header

        const rowErrors = await this.validateRow(row, lineNumber, template);
        errors.push(...rowErrors);

        if (rowErrors.length === 0) {
          validRows++;
          // Extract amount
          const amount = this.extractAmount(row, template);
          if (amount) {
            totalAmount += amount;
          }
          // Track recipients
          const phone = this.extractPhoneNumber(row, template);
          if (phone) {
            recipients.add(phone);
          }
        }
      }

      // Check for duplicates within batch
      const duplicateErrors = this.checkDuplicates(rows, errors);
      errors.push(...duplicateErrors);

      const valid = errors.filter((e) => e.severity === "error").length === 0;

      return {
        valid,
        totalRows: rows.length,
        validRows,
        errorRows: rows.length - validRows,
        errors,
        warnings: this.generateWarnings(errors, totalAmount),
        statistics: {
          totalAmount: Math.round(totalAmount * 100) / 100,
          recipientCount: recipients.size,
          batchSize: validRows,
          estimatedDuration: this.estimateDuration(validRows),
        },
      };
    } catch (error) {
      logger.error(`CSV validation failed: ${error}`);
      throw error;
    }
  }

  /**
   * Validate individual row
   */
  private static async validateRow(
    row: Record<string, any>,
    lineNumber: number,
    template: any,
  ): Promise<ValidationError[]> {
    const errors: ValidationError[] = [];

    // Required fields (reference is optional and auto-generated if missing)
    const requiredFields = ["phone", "amount"];

    for (const field of requiredFields) {
      if (!row[field] || String(row[field]).trim() === "") {
        errors.push({
          lineNumber,
          field,
          value: row[field] || "",
          issue: `Missing required field: ${field}`,
          severity: "error",
          fixable: false,
        });
      }
    }

    // Validate phone number
    if (row.phone) {
      const phoneError = this.validatePhoneNumber(row.phone, lineNumber);
      if (phoneError) errors.push(phoneError);
    }

    // Validate amount
    if (row.amount) {
      const amountError = this.validateAmount(row.amount, lineNumber);
      if (amountError) errors.push(amountError);
    }

    // Validate name (optional but check format)
    if (row.name) {
      const nameError = this.validateName(row.name, lineNumber);
      if (nameError) errors.push(nameError);
    }

    // Validate reference
    if (row.reference) {
      if (String(row.reference).length > 50) {
        errors.push({
          lineNumber,
          field: "reference",
          value: row.reference,
          issue: "Reference exceeds 50 characters",
          severity: "warning",
          fixable: true,
          suggestion: String(row.reference).substring(0, 50),
        });
      }
    }

    return errors;
  }

  /**
   * Validate phone number format
   */
  private static validatePhoneNumber(
    phone: string,
    lineNumber: number,
  ): ValidationError | null {
    const cleanPhone = String(phone).trim();

    // Check if empty
    if (!cleanPhone) {
      return {
        lineNumber,
        field: "phone",
        value: phone,
        issue: "Phone number is empty",
        severity: "error",
        fixable: false,
      };
    }

    // Remove common formatting
    const normalized = cleanPhone.replace(/[\s\-\(\)]/g, "");

    // Malawi phone numbers: 255XX XXX XXX or +255XX XXX XXX
    // Also support 07XX XXX XXX (local format)
    const mwPhoneRegex = /^(\+265|265|0)([0-9]{9,10})$/;

    if (!mwPhoneRegex.test(normalized)) {
      return {
        lineNumber,
        field: "phone",
        value: phone,
        issue: "Invalid phone number format (expected MW format)",
        severity: "error",
        fixable: true,
        suggestion: this.normalizePhoneNumber(phone),
      };
    }

    return null;
  }

  /**
   * Normalize phone number to standard format
   */
  private static normalizePhoneNumber(phone: string): string {
    let normalized = String(phone).replace(/[\s\-\(\)]/g, "");

    // Add country code if missing
    if (normalized.startsWith("0")) {
      normalized = "265" + normalized.substring(1);
    } else if (!normalized.startsWith("265")) {
      normalized = "265" + normalized;
    }

    return normalized;
  }

  /**
   * Validate amount
   */
  private static validateAmount(
    amount: string,
    lineNumber: number,
  ): ValidationError | null {
    const numAmount = parseFloat(String(amount).trim());

    if (isNaN(numAmount)) {
      return {
        lineNumber,
        field: "amount",
        value: amount,
        issue: "Amount must be a valid number",
        severity: "error",
        fixable: false,
      };
    }

    if (numAmount <= 0) {
      return {
        lineNumber,
        field: "amount",
        value: amount,
        issue: "Amount must be greater than 0",
        severity: "error",
        fixable: false,
      };
    }

    // Malawi minimum transaction
    if (numAmount < 100) {
      return {
        lineNumber,
        field: "amount",
        value: amount,
        issue: "Amount below minimum (MWK 100)",
        severity: "warning",
        fixable: false,
      };
    }

    // Check reasonable maximum
    if (numAmount > 5000000) {
      return {
        lineNumber,
        field: "amount",
        value: amount,
        issue: "Amount exceeds typical maximum (MWK 5M)",
        severity: "warning",
        fixable: false,
      };
    }

    return null;
  }

  /**
   * Validate name field
   */
  private static validateName(
    name: string,
    lineNumber: number,
  ): ValidationError | null {
    if (String(name).trim().length < 2) {
      return {
        lineNumber,
        field: "name",
        value: name,
        issue: "Name too short (minimum 2 characters)",
        severity: "warning",
        fixable: false,
      };
    }

    return null;
  }

  /**
   * Check for duplicate phone numbers
   */
  private static checkDuplicates(
    rows: Record<string, any>[],
    existingErrors: ValidationError[],
  ): ValidationError[] {
    const phoneMap = new Map<string, number[]>();
    const duplicateErrors: ValidationError[] = [];

    rows.forEach((row, i) => {
      const lineNumber = i + 2;
      const phone = row.phone ? this.normalizePhoneNumber(row.phone) : null;

      if (phone && !existingErrors.some((e) => e.lineNumber === lineNumber)) {
        if (!phoneMap.has(phone)) {
          phoneMap.set(phone, []);
        }
        phoneMap.get(phone)!.push(lineNumber);
      }
    });

    // Flag duplicates
    phoneMap.forEach((lines, phone) => {
      if (lines.length > 1) {
        lines.forEach((lineNumber) => {
          duplicateErrors.push({
            lineNumber,
            field: "phone",
            value: phone,
            issue: `Duplicate phone number (appears ${lines.length} times)`,
            severity: "warning",
            fixable: false,
          });
        });
      }
    });

    return duplicateErrors;
  }

  /**
   * Extract amount from row
   */
  private static extractAmount(
    row: Record<string, any>,
    template: any,
  ): number | null {
    const amount = row.amount || row.Amount || row.AMOUNT;
    return amount ? parseFloat(String(amount)) : null;
  }

  /**
   * Extract phone number from row
   */
  private static extractPhoneNumber(
    row: Record<string, any>,
    template: any,
  ): string | null {
    const phone = row.phone || row.Phone || row.PHONE;
    return phone ? String(phone).trim() : null;
  }

  /**
   * Generate warnings based on validation results
   */
  private static generateWarnings(
    errors: ValidationError[],
    totalAmount: number,
  ): string[] {
    const warnings: string[] = [];

    const warningCount = errors.filter((e) => e.severity === "warning").length;
    if (warningCount > 0) {
      warnings.push(`${warningCount} warnings found in CSV`);
    }

    if (totalAmount > 50000000) {
      warnings.push(
        `Large batch total (MWK ${totalAmount.toLocaleString()}). Verify amount.`,
      );
    }

    return warnings;
  }

  /**
   * Estimate processing duration
   */
  private static estimateDuration(rowCount: number): string {
    // Assume ~5 seconds per payment
    const seconds = rowCount * 5;
    const minutes = Math.ceil(seconds / 60);

    if (minutes < 1) return "< 1 minute";
    if (minutes === 1) return "1 minute";
    if (minutes < 60) return `${minutes} minutes`;

    const hours = Math.ceil(minutes / 60);
    if (hours === 1) return "1 hour";
    return `${hours} hours`;
  }

  /**
   * Apply auto-fixes to validation errors
   */
  static applyAutoFixes(csvContent: string, errors: ValidationError[]): string {
    const lines = csvContent.split("\n");
    const fixableErrors = errors.filter((e) => e.fixable);

    for (const error of fixableErrors) {
      if (error.suggestion && error.lineNumber - 1 < lines.length) {
        const line = lines[error.lineNumber - 1];
        const parts = line.split(",");

        // Find and replace the field
        const headerLine = lines[0];
        const headers = headerLine.split(",");
        const fieldIndex = headers.findIndex((h) =>
          h.toLowerCase().includes(error.field.toLowerCase()),
        );

        if (fieldIndex !== -1) {
          parts[fieldIndex] = error.suggestion;
          lines[error.lineNumber - 1] = parts.join(",");
        }
      }
    }

    return lines.join("\n");
  }

  /**
   * Save validation results for audit trail
   */
  static async saveValidationLog(
    batchId: string,
    result: ValidationResult,
    errors: ValidationError[],
  ) {
    try {
      const log = await prisma.csvImportLog.create({
        data: {
          batchId,
          fileName: `batch_${batchId}.csv`,
          totalRows: result.totalRows,
          validRows: result.validRows,
          failedRows: result.errorRows,
          duplicateRows: errors.filter((e) => e.issue.includes("Duplicate"))
            .length,
          autoFixedRows: errors.filter((e) => e.fixable).length,
        },
      });

      // Save individual errors
      for (const error of errors) {
        await prisma.csvValidationError.create({
          data: {
            importLogId: log.id,
            lineNumber: error.lineNumber,
            field: error.field,
            value: error.value,
            errorMessage: error.issue,
            suggestedFix: error.suggestion,
            severity: error.severity,
          },
        });
      }

      return log;
    } catch (error) {
      logger.error(`Failed to save validation log: ${error}`);
      throw error;
    }
  }
}

export default CsvValidatorService;
