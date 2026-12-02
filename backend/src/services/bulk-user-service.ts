import { parse } from "csv-parse/sync";
import * as bcrypt from "bcrypt";
import db from "@/config/db";
import { auditService } from "@/services/audit-service";
import { emailService } from "@/services/email-service";
import { UserRole } from "@prisma/client";

export interface BulkUserImportRow {
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

export interface BulkImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: Array<{ row: number; email: string; error: string }>;
  createdUsers: Array<{ email: string; tempPassword: string }>;
}

/**
 * Service for bulk importing users from CSV
 */
export const bulkUserService = {
  /**
   * Validate user role
   */
  isValidRole(role: string): role is UserRole {
    return ["ADMIN", "FINANCE", "VIEWER"].includes(role);
  },

  /**
   * Generate temporary password
   */
  generateTempPassword(): string {
    return Math.random().toString(36).slice(-12);
  },

  /**
   * Parse CSV file content
   */
  parseCSV(fileContent: string): BulkUserImportRow[] {
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    return records.map((row: any) => ({
      email: row.email?.trim(),
      firstName: row.firstName?.trim(),
      lastName: row.lastName?.trim(),
      role: row.role?.trim().toUpperCase(),
    }));
  },

  /**
   * Validate bulk import data
   */
  validate(users: BulkUserImportRow[]): Array<{ row: number; error: string }> {
    const errors: Array<{ row: number; error: string }> = [];

    users.forEach((user, index) => {
      const row = index + 2; // CSV header is row 1, data starts at row 2

      if (!user.email) {
        errors.push({ row, error: "Email is required" });
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) {
        errors.push({ row, error: "Invalid email format" });
      }

      if (!user.firstName?.trim()) {
        errors.push({ row, error: "First name is required" });
      }

      if (!user.lastName?.trim()) {
        errors.push({ row, error: "Last name is required" });
      }

      if (!user.role || !this.isValidRole(user.role)) {
        errors.push({
          row,
          error: `Invalid role: ${user.role}. Must be ADMIN, FINANCE, or VIEWER`,
        });
      }
    });

    return errors;
  },

  /**
   * Import users in bulk
   */
  async importUsers(
    fileContent: string,
    userId: string,
    baseUrl: string,
  ): Promise<BulkImportResult> {
    const result: BulkImportResult = {
      total: 0,
      successful: 0,
      failed: 0,
      errors: [],
      createdUsers: [],
    };

    try {
      // Parse CSV
      const users = this.parseCSV(fileContent);
      result.total = users.length;

      // Validate
      const validationErrors = this.validate(users);
      result.errors.push(
        ...validationErrors.map((err) => ({
          ...err,
          email: users[err.row - 2]?.email || "unknown",
        })),
      );

      // Import valid users
      for (let i = 0; i < users.length; i++) {
        const user = users[i];
        const row = i + 2;

        try {
          // Check if user already exists
          const existingUser = await db.user.findUnique({
            where: { email: user.email },
          });

          if (existingUser) {
            result.errors.push({
              row,
              email: user.email,
              error: "User already exists",
            });
            result.failed++;
            continue;
          }

          // Generate temporary password
          const tempPassword = this.generateTempPassword();
          const hashedPassword = await bcrypt.hash(tempPassword, 10);

          // Create user
          const newUser = await db.user.create({
            data: {
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName,
              role: user.role as UserRole,
              password: hashedPassword,
            },
          });

          result.createdUsers.push({
            email: user.email,
            tempPassword,
          });

          // Send welcome email
          await emailService.sendAccountCreated(user.email, {
            firstName: user.firstName,
            tempPassword,
            loginUrl: baseUrl,
            role: user.role,
          });

          // Log audit entry
          await auditService.log({
            userId,
            action: "USER_CREATED_BULK",
            resource: "User",
            resourceId: newUser.id,
            changes: { email: user.email, role: user.role },
          });

          result.successful++;
        } catch (error) {
          result.errors.push({
            row,
            email: user.email,
            error: error instanceof Error ? error.message : "Unknown error",
          });
          result.failed++;
        }
      }

      // Log bulk import
      await auditService.log({
        userId,
        action: "BULK_USER_IMPORT",
        resource: "User",
        resourceId: "bulk-import",
        changes: {
          total: result.total,
          successful: result.successful,
          failed: result.failed,
        },
      });

      return result;
    } catch (error) {
      throw new Error(
        `Failed to import users: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  },
};
