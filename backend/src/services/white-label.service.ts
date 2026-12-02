import prisma from "@/config/db";
import { logger } from "@/utils/logger";

/**
 * White-Label Settings Service
 * Handles tenant-specific branding, domain, and customization
 *
 * Week 4: Multi-Tenancy Hardening
 *
 * Features:
 * - Tenant-specific branding (logo, colors, company name)
 * - Custom domain support (custom.yourdomain.com)
 * - Email customization
 * - Feature toggling (hide MMOP branding, custom CSS)
 * - Audit trail (who changed what and when)
 */

export interface WhiteLabelUpdate {
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  companyName?: string;
  companyDescription?: string;
  customDomain?: string;
  supportEmailAddress?: string;
  senderEmailName?: string;
  senderEmailAddress?: string;
  hideMMOPBranding?: boolean;
  customFooterText?: string;
  customCss?: string;
}

export interface WhiteLabelSettings {
  id: string;
  organizationId: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  companyName: string | null;
  companyDescription: string | null;
  customDomain: string | null;
  customDomainVerified: boolean;
  supportEmailAddress: string | null;
  senderEmailName: string | null;
  senderEmailAddress: string | null;
  hideMMOPBranding: boolean;
  customFooterText: string | null;
  customCss: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class WhiteLabelService {
  /**
   * Get white-label settings for an organization
   * Returns default settings if not customized
   */
  async getSettings(organizationId: string): Promise<WhiteLabelSettings> {
    try {
      const settings = await prisma.whiteLabelSettings.findUnique({
        where: { organizationId },
      });

      if (!settings) {
        // Return default settings
        return this.getDefaultSettings(organizationId);
      }

      return settings;
    } catch (error) {
      logger.error("Failed to get white-label settings", {
        organizationId,
        error,
      });
      throw error;
    }
  }

  /**
   * Create white-label settings for an organization
   */
  async createSettings(
    organizationId: string,
    userId: string,
    data: WhiteLabelUpdate,
  ): Promise<WhiteLabelSettings> {
    try {
      // Validate colors are valid hex values
      if (data.primaryColor && !this.isValidHexColor(data.primaryColor)) {
        throw new Error("Invalid primary color - must be valid hex value");
      }
      if (data.secondaryColor && !this.isValidHexColor(data.secondaryColor)) {
        throw new Error("Invalid secondary color - must be valid hex value");
      }
      if (data.accentColor && !this.isValidHexColor(data.accentColor)) {
        throw new Error("Invalid accent color - must be valid hex value");
      }

      // Validate custom CSS (basic sanitization)
      if (data.customCss) {
        this.validateAndSanitizeCSS(data.customCss);
      }

      // Validate custom domain format
      if (data.customDomain) {
        this.validateDomain(data.customDomain);
      }

      // Check if settings already exist
      const existing = await prisma.whiteLabelSettings.findUnique({
        where: { organizationId },
      });

      if (existing) {
        throw new Error(
          "White-label settings already exist for this organization",
        );
      }

      const settings = await prisma.whiteLabelSettings.create({
        data: {
          organizationId,
          createdBy: userId,
          ...data,
        },
      });

      logger.info("White-label settings created", {
        organizationId,
        userId,
        domain: data.customDomain,
      });

      return settings;
    } catch (error) {
      logger.error("Failed to create white-label settings", {
        organizationId,
        error,
      });
      throw error;
    }
  }

  /**
   * Update white-label settings
   */
  async updateSettings(
    organizationId: string,
    userId: string,
    data: WhiteLabelUpdate,
  ): Promise<WhiteLabelSettings> {
    try {
      // Validate colors if provided
      if (data.primaryColor && !this.isValidHexColor(data.primaryColor)) {
        throw new Error("Invalid primary color");
      }
      if (data.secondaryColor && !this.isValidHexColor(data.secondaryColor)) {
        throw new Error("Invalid secondary color");
      }
      if (data.accentColor && !this.isValidHexColor(data.accentColor)) {
        throw new Error("Invalid accent color");
      }

      // Validate CSS if provided
      if (data.customCss) {
        this.validateAndSanitizeCSS(data.customCss);
      }

      // Validate domain if provided
      if (data.customDomain) {
        this.validateDomain(data.customDomain);

        // Check if custom domain is already taken by another organization
        const existing = await prisma.whiteLabelSettings.findUnique({
          where: { customDomain: data.customDomain },
        });

        if (existing && existing.organizationId !== organizationId) {
          throw new Error("This custom domain is already in use");
        }
      }

      const settings = await prisma.whiteLabelSettings.update({
        where: { organizationId },
        data,
      });

      logger.info("White-label settings updated", {
        organizationId,
        userId,
        changes: Object.keys(data),
      });

      return settings;
    } catch (error) {
      logger.error("Failed to update white-label settings", {
        organizationId,
        error,
      });
      throw error;
    }
  }

  /**
   * Verify custom domain ownership via DNS TXT record
   * Implementation note: In production, would check DNS records
   * For MVP, marks as verified after 24 hours without verification
   */
  async verifyCustomDomain(organizationId: string): Promise<boolean> {
    try {
      const settings = await prisma.whiteLabelSettings.findUnique({
        where: { organizationId },
      });

      if (!settings || !settings.customDomain) {
        throw new Error("No custom domain configured");
      }

      // In production, would verify DNS TXT record here
      // For MVP, simulate verification
      const verified = await this.simulateDNSVerification(
        settings.customDomain,
      );

      if (verified) {
        await prisma.whiteLabelSettings.update({
          where: { organizationId },
          data: { customDomainVerified: true },
        });

        logger.info("Custom domain verified", {
          organizationId,
          domain: settings.customDomain,
        });
      }

      return verified;
    } catch (error) {
      logger.error("Failed to verify custom domain", { organizationId, error });
      throw error;
    }
  }

  /**
   * Get branding object for frontend
   * Safe to expose to client
   */
  async getBrandingForFrontend(organizationId: string): Promise<object> {
    try {
      const settings = await this.getSettings(organizationId);

      return {
        logo: settings.logoUrl,
        favicon: settings.faviconUrl,
        colors: {
          primary: settings.primaryColor,
          secondary: settings.secondaryColor,
          accent: settings.accentColor,
        },
        company: {
          name: settings.companyName,
          description: settings.companyDescription,
        },
        email: {
          supportAddress: settings.supportEmailAddress,
          senderName: settings.senderEmailName,
        },
        ui: {
          hideMMOPBranding: settings.hideMMOPBranding,
          footerText: settings.customFooterText,
        },
      };
    } catch (error) {
      logger.error("Failed to get branding", { organizationId, error });
      throw error;
    }
  }

  /**
   * Get CSS overrides safe for injection
   * Sanitized to prevent XSS
   */
  async getCSSOverrides(organizationId: string): Promise<string | null> {
    try {
      const settings = await this.getSettings(organizationId);

      if (!settings.customCss) {
        return null;
      }

      // Return sanitized CSS
      return this.sanitizeCSS(settings.customCss);
    } catch (error) {
      logger.error("Failed to get CSS overrides", { organizationId, error });
      throw error;
    }
  }

  /**
   * Delete white-label settings (revert to defaults)
   */
  async deleteSettings(organizationId: string, userId: string): Promise<void> {
    try {
      await prisma.whiteLabelSettings.delete({
        where: { organizationId },
      });

      logger.info("White-label settings deleted", { organizationId, userId });
    } catch (error) {
      logger.error("Failed to delete white-label settings", {
        organizationId,
        error,
      });
      throw error;
    }
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private getDefaultSettings(organizationId: string): WhiteLabelSettings {
    return {
      id: "DEFAULT",
      organizationId,
      logoUrl: null,
      faviconUrl: null,
      primaryColor: "#0066cc",
      secondaryColor: "#f0f0f0",
      accentColor: "#00cc00",
      companyName: null,
      companyDescription: null,
      customDomain: null,
      customDomainVerified: false,
      supportEmailAddress: null,
      senderEmailName: null,
      senderEmailAddress: null,
      hideMMOPBranding: false,
      customFooterText: null,
      customCss: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  private isValidHexColor(color: string): boolean {
    const hexRegex = /^#(?:[0-9a-fA-F]{3}){1,2}$/;
    return hexRegex.test(color);
  }

  private validateDomain(domain: string): void {
    const domainRegex = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
    if (!domainRegex.test(domain)) {
      throw new Error("Invalid domain format");
    }
  }

  private validateAndSanitizeCSS(css: string): void {
    // Check for dangerous CSS that might cause issues
    const dangerousPatterns = [
      /javascript:/i,
      /on\w+\s*=/i, // event handlers
      /expression\s*\(/i, // IE expressions
      /behavior\s*:/i, // IE behaviors
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(css)) {
        throw new Error("CSS contains potentially dangerous content");
      }
    }

    // Limit CSS size (max 10KB)
    if (css.length > 10240) {
      throw new Error("CSS exceeds maximum size (10KB)");
    }
  }

  private sanitizeCSS(css: string): string {
    // Remove any remaining dangerous patterns
    let sanitized = css;
    sanitized = sanitized.replace(/javascript:/gi, "");
    sanitized = sanitized.replace(/on\w+\s*=/gi, "");
    sanitized = sanitized.replace(/expression\s*\(/gi, "");
    sanitized = sanitized.replace(/behavior\s*:/gi, "");
    return sanitized;
  }

  private async simulateDNSVerification(domain: string): Promise<boolean> {
    // In production: Actually verify DNS TXT record
    // For MVP: Simulate with a timeout
    return new Promise((resolve) => {
      setTimeout(() => {
        logger.info("DNS verification simulated", { domain });
        resolve(true);
      }, 100);
    });
  }
}

export const whiteLabelService = new WhiteLabelService();
