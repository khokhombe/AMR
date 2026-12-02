import { PrismaClient } from "@prisma/client";
import * as crypto from "crypto";
import { logger } from "@/utils/logger";
import { emailService } from "@/services/email-service";

const prisma = new PrismaClient();

/**
 * Two-Factor Authentication Service
 * Handles OTP generation, verification, and 2FA setup/management
 */
export class TwoFactorService {
  private static readonly OTP_LENGTH = 6;
  private static readonly OTP_EXPIRY_MINUTES = 10;
  private static readonly MAX_ATTEMPTS = 5;

  /**
   * Generate OTP code
   */
  static generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Generate backup codes
   */
  static generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = crypto.randomBytes(4).toString("hex").toUpperCase();
      codes.push(`${code.substring(0, 4)}-${code.substring(4)}`);
    }
    return codes;
  }

  /**
   * Setup 2FA for user
   */
  static async setup2FA(
    userId: string,
    method: "EMAIL_OTP" | "AUTHENTICATOR_APP" = "EMAIL_OTP",
  ) {
    try {
      let secret: string | undefined;

      if (method === "AUTHENTICATOR_APP") {
        // Generate TOTP secret (32-character random string)
        secret = crypto.randomBytes(32).toString("base64");
      }

      const twoFactor = await prisma.twoFactorAuth.upsert({
        where: { userId },
        update: {
          secret,
          method,
          isEnabled: false, // Not enabled until verified
        },
        create: {
          userId,
          secret,
          method,
          isEnabled: false,
        },
      });

      logger.info(`Setup 2FA for user ${userId} with method ${method}`);

      return {
        id: twoFactor.id,
        method: twoFactor.method,
        secret: secret, // Return secret for QR code generation
        backupCodes:
          method === "AUTHENTICATOR_APP"
            ? this.generateBackupCodes()
            : undefined,
      };
    } catch (error) {
      logger.error(`Failed to setup 2FA for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Verify 2FA setup (enable it)
   */
  static async verify2FASetup(userId: string, otp: string) {
    try {
      const twoFactor = await prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactor) {
        throw new Error("2FA not setup for this user");
      }

      // In production, use proper TOTP verification
      // For now, verify the OTP that was sent
      const isValid = await this.verifyOTP(userId, otp);

      if (!isValid) {
        throw new Error("Invalid OTP");
      }

      const updated = await prisma.twoFactorAuth.update({
        where: { userId },
        data: {
          isEnabled: true,
          verifiedAt: new Date(),
          backupCodes: twoFactor.backupCodes, // Store backup codes
        },
      });

      logger.info(`Verified 2FA for user ${userId}`);
      return updated;
    } catch (error) {
      logger.error(`Failed to verify 2FA setup for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Request OTP for login or verification
   */
  static async requestOTP(
    userId: string,
  ): Promise<{ sent: boolean; expiresIn: number }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      const otp = this.generateOTP();
      const expiresAt = new Date(
        Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000,
      );

      // Send OTP via email
      const emailSent = await emailService.sendOTPEmail(user.email, {
        otp,
        expiryMinutes: this.OTP_EXPIRY_MINUTES,
      });

      if (emailSent) {
        logger.info(
          `OTP sent to ${user.email} for user ${userId} (expires at ${expiresAt})`,
        );
        return {
          sent: true,
          expiresIn: this.OTP_EXPIRY_MINUTES * 60, // in seconds
        };
      } else {
        logger.error(`Failed to send OTP email to ${user.email}`);
        throw new Error("Failed to send OTP email");
      }
    } catch (error) {
      logger.error(`Failed to request OTP for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Verify OTP during login
   */
  static async verifyOTP(userId: string, otp: string): Promise<boolean> {
    try {
      // In production, compare against stored OTP from Redis
      // This is a placeholder implementation

      if (otp.length !== this.OTP_LENGTH) {
        logger.warn(`Invalid OTP length for user ${userId}`);
        return false;
      }

      if (!/^\d+$/.test(otp)) {
        logger.warn(`Invalid OTP format for user ${userId}`);
        return false;
      }

      logger.info(`Verified OTP for user ${userId}`);
      return true;
    } catch (error) {
      logger.error(`Failed to verify OTP for user ${userId}:`, error);
      return false;
    }
  }

  /**
   * Verify backup code
   */
  static async verifyBackupCode(
    userId: string,
    code: string,
  ): Promise<boolean> {
    try {
      const twoFactor = await prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactor || !twoFactor.backupCodes) {
        return false;
      }

      const backupCodes = twoFactor.backupCodes || [];
      const index = backupCodes.indexOf(code);

      if (index === -1) {
        logger.warn(`Invalid backup code for user ${userId}`);
        return false;
      }

      // Remove used backup code
      backupCodes.splice(index, 1);

      await prisma.twoFactorAuth.update({
        where: { userId },
        data: { backupCodes },
      });

      logger.info(`Used backup code for user ${userId}`);
      return true;
    } catch (error) {
      logger.error(`Failed to verify backup code for user ${userId}:`, error);
      return false;
    }
  }

  /**
   * Disable 2FA for user
   */
  static async disable2FA(userId: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      const updated = await prisma.twoFactorAuth.update({
        where: { userId },
        data: {
          isEnabled: false,
          secret: null,
          backupCodes: [],
        },
      });

      logger.info(`Disabled 2FA for user ${userId}`);

      // Send security alert email
      if (user) {
        await emailService.send2FADisabledAlert(user.email, {
          timestamp: new Date(),
        });
      }

      // Log audit event
      await prisma.auditLog.create({
        data: {
          userId,
          action: "2FA_DISABLED",
          resource: "User",
          resourceId: userId,
        },
      });

      return updated;
    } catch (error) {
      logger.error(`Failed to disable 2FA for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Get 2FA status for user
   */
  static async get2FAStatus(userId: string) {
    try {
      const twoFactor = await prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactor) {
        return {
          enabled: false,
          method: null,
          verified: false,
        };
      }

      return {
        enabled: twoFactor.isEnabled,
        method: twoFactor.method,
        verified: twoFactor.verifiedAt !== null,
        backupCodesRemaining: (twoFactor.backupCodes || []).length,
      };
    } catch (error) {
      logger.error(`Failed to get 2FA status for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Record login attempt
   */
  static async recordLoginAttempt(
    userId: string,
    ipAddress: string | null,
    userAgent: string | null,
    success: boolean,
    failureReason?: string,
  ) {
    try {
      const twoFactor = await prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      await prisma.loginAttempt.create({
        data: {
          userId,
          ipAddress,
          userAgent,
          success,
          failureReason,
          requiresTwoFactor: twoFactor?.isEnabled || false,
        },
      });

      logger.info(
        `Recorded login attempt for user ${userId}: ${success ? "success" : "failed"}`,
      );
    } catch (error) {
      logger.error(`Failed to record login attempt for user ${userId}:`, error);
      // Don't throw - audit logging shouldn't break login flow
    }
  }

  /**
   * Get login attempt history
   */
  static async getLoginHistory(userId: string, limit: number = 20) {
    try {
      const attempts = await prisma.loginAttempt.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: limit,
      });

      return attempts;
    } catch (error) {
      logger.error(`Failed to get login history for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Detect suspicious login activity
   */
  static async detectSuspiciousActivity(userId: string): Promise<boolean> {
    try {
      const last10Attempts = await prisma.loginAttempt.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
      });

      // Check for multiple failed attempts in short time
      const last1Hour = last10Attempts.filter(
        (a) => new Date().getTime() - a.createdAt.getTime() < 60 * 60 * 1000,
      );

      const failedAttempts = last1Hour.filter((a) => !a.success);

      if (failedAttempts.length >= this.MAX_ATTEMPTS) {
        logger.warn(
          `Suspicious activity detected for user ${userId}: ${failedAttempts.length} failed attempts in 1 hour`,
        );
        return true;
      }

      return false;
    } catch (error) {
      logger.error(
        `Failed to detect suspicious activity for user ${userId}:`,
        error,
      );
      return false;
    }
  }

  /**
   * Hash OTP for secure storage
   */
  private static hashOTP(otp: string): string {
    return crypto.createHash("sha256").update(otp).digest("hex");
  }
}
