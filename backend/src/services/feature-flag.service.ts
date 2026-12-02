import {
  PrismaClient,
  FeatureFlag,
  FeatureFlagOverride,
  SubscriptionPlan,
} from "@prisma/client";
import { logger } from "@/utils/logger";

/**
 * Feature Flag Service
 *
 * Manages feature flags with support for:
 * - Organization-level overrides
 * - User-level overrides
 * - Tier-based feature access
 * - Gradual rollout (percentage-based)
 *
 * Enables tiered pricing from Day 1:
 * - FREE tier: Basic features only
 * - STARTER tier: Core features
 * - PROFESSIONAL tier: Advanced features
 * - ENTERPRISE tier: All features
 */

interface FeatureFlagCheckOptions {
  organizationId?: string;
  userId?: string;
  tier?: SubscriptionPlan;
}

interface FeatureFlagWithOverrides extends FeatureFlag {
  overrides: FeatureFlagOverride[];
}

export class FeatureFlagService {
  // In-memory cache for flags (refresh every 5 minutes)
  private flagCache: Map<string, FeatureFlagWithOverrides> = new Map();
  private lastCacheRefresh: number = 0;
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  // Define all feature flags in one place
  private readonly FEATURE_FLAGS = {
    // Core features (available to all)
    PAYMENTS_SEND: "payments_send",
    PAYMENTS_VIEW: "payments_view",
    BASIC_REPORTS: "basic_reports",

    // Starter tier features
    MULTI_PROVIDER: "multi_provider",
    BATCH_SCHEDULING: "batch_scheduling",
    CSV_IMPORT: "csv_import",

    // Professional tier features
    ADVANCED_RECONCILIATION: "advanced_reconciliation",
    CUSTOM_REPORTS: "custom_reports",
    API_ACCESS: "api_access",
    APPROVAL_WORKFLOWS: "approval_workflows",
    RECIPIENT_PORTAL: "recipient_portal",

    // Enterprise tier features
    AI_FRAUD_DETECTION: "ai_fraud_detection",
    WHITE_LABEL: "white_label",
    SSO_INTEGRATION: "sso_integration",
    ADVANCED_ANALYTICS: "advanced_analytics",
    CUSTOM_INTEGRATIONS: "custom_integrations",

    // Beta features
    WHATSAPP_NOTIFICATIONS: "whatsapp_notifications",
    QUICKBOOKS_INTEGRATION: "quickbooks_integration",
    MOBILE_APP: "mobile_app",
  } as const;

  constructor(private readonly db: PrismaClient) {}

  /**
   * Get all available feature flags
   */
  async getAllFlags(): Promise<FeatureFlagWithOverrides[]> {
    await this.refreshCacheIfNeeded();

    // Return all flags from cache
    return Array.from(this.flagCache.values());
  }

  /**
   * Check if a feature is enabled for an organization/user
   *
   * Resolution order:
   * 1. User-specific override (if userId provided)
   * 2. Organization-specific override
   * 3. Default flag setting
   * 4. Tier-based access check
   * 5. Gradual rollout check
   */
  async isFeatureEnabled(
    featureKey: string,
    options: FeatureFlagCheckOptions,
  ): Promise<boolean> {
    try {
      await this.refreshCacheIfNeeded();

      const flag = this.flagCache.get(featureKey);
      if (!flag) {
        logger.warn(`Feature flag not found: ${featureKey}`);
        return false;
      }

      // Check user-level override first (highest priority)
      if (options.userId) {
        const userOverride = flag.overrides.find(
          (o) => o.userId === options.userId && !o.organizationId,
        );
        if (userOverride) {
          return userOverride.enabled;
        }
      }

      // Check organization-level override
      if (options.organizationId) {
        const orgOverride = flag.overrides.find(
          (o) => o.organizationId === options.organizationId && !o.userId,
        );
        if (orgOverride) {
          return orgOverride.enabled;
        }
      }

      // Check tier-based access
      if (flag.requiredTier && options.tier) {
        if (!this.isTierEligible(options.tier, flag.requiredTier)) {
          return false;
        }
      }

      // Check gradual rollout
      if (flag.rolloutPercent < 100 && options.organizationId) {
        const rolloutHash = this.hashRollout(
          options.organizationId,
          featureKey,
        );
        if (rolloutHash >= flag.rolloutPercent) {
          return false;
        }
      }

      // Return default setting
      return flag.defaultEnabled;
    } catch (error) {
      logger.error("Error checking feature flag", {
        featureKey,
        organizationId: options.organizationId,
        error,
      });

      // Fail open - allow access if flag check fails
      return true;
    }
  }

  /**
   * Create or update a feature flag
   */
  async createOrUpdateFlag(
    key: string,
    data: {
      name: string;
      description: string;
      defaultEnabled?: boolean;
      rolloutPercent?: number;
      requiredTier?: SubscriptionPlan;
      category?: string;
    },
  ): Promise<FeatureFlag> {
    const flag = await this.db.featureFlag.upsert({
      where: { key },
      update: {
        name: data.name,
        description: data.description,
        defaultEnabled: data.defaultEnabled ?? false,
        rolloutPercent: data.rolloutPercent ?? 0,
        requiredTier: data.requiredTier,
        category: data.category ?? "general",
      },
      create: {
        key,
        name: data.name,
        description: data.description,
        defaultEnabled: data.defaultEnabled ?? false,
        rolloutPercent: data.rolloutPercent ?? 0,
        requiredTier: data.requiredTier,
        category: data.category ?? "general",
      },
    });

    // Invalidate cache
    this.flagCache.delete(key);

    return flag;
  }

  /**
   * Set an override for an organization or user
   */
  async setOverride(
    flagKey: string,
    enabled: boolean,
    options: {
      organizationId?: string;
      userId?: string;
      reason?: string;
      createdBy?: string;
    },
  ): Promise<FeatureFlagOverride> {
    if (!options.organizationId && !options.userId) {
      throw new Error("Either organizationId or userId must be provided");
    }

    const flag = await this.db.featureFlag.findUnique({
      where: { key: flagKey },
    });

    if (!flag) {
      throw new Error(`Feature flag not found: ${flagKey}`);
    }

    const override = await this.db.featureFlagOverride.upsert({
      where: {
        flagId_organizationId_userId: {
          flagId: flag.id,
          organizationId: options.organizationId ?? null,
          userId: options.userId ?? null,
        },
      },
      update: {
        enabled,
        reason: options.reason,
      },
      create: {
        flagId: flag.id,
        organizationId: options.organizationId,
        userId: options.userId,
        enabled,
        reason: options.reason,
        createdBy: options.createdBy,
      },
    });

    // Invalidate cache
    this.flagCache.delete(flagKey);

    logger.info("Feature flag override set", {
      flagKey,
      organizationId: options.organizationId,
      userId: options.userId,
      enabled,
    });

    return override;
  }

  /**
   * Get overrides for an organization
   */
  async getOrgOverrides(
    organizationId: string,
  ): Promise<FeatureFlagOverride[]> {
    return this.db.featureFlagOverride.findMany({
      where: {
        organizationId,
        userId: null,
      },
      include: {
        flag: true,
      },
    });
  }

  /**
   * Get overrides for a user
   */
  async getUserOverrides(userId: string): Promise<FeatureFlagOverride[]> {
    return this.db.featureFlagOverride.findMany({
      where: {
        userId,
      },
      include: {
        flag: true,
      },
    });
  }

  /**
   * Initialize default feature flags
   */
  async initializeDefaultFlags(): Promise<void> {
    const flagDefs = [
      // Core features (FREE tier)
      {
        key: this.FEATURE_FLAGS.PAYMENTS_SEND,
        name: "Send Payments",
        description: "Send bulk payments via mobile money providers",
        defaultEnabled: true,
        category: "core",
      },
      {
        key: this.FEATURE_FLAGS.PAYMENTS_VIEW,
        name: "View Payments",
        description: "View payment history and status",
        defaultEnabled: true,
        category: "core",
      },
      {
        key: this.FEATURE_FLAGS.BASIC_REPORTS,
        name: "Basic Reports",
        description: "Access to basic transaction reports",
        defaultEnabled: true,
        category: "core",
      },

      // Starter tier features
      {
        key: this.FEATURE_FLAGS.MULTI_PROVIDER,
        name: "Multi-Provider Support",
        description: "Send payments via multiple mobile money providers",
        defaultEnabled: false,
        requiredTier: "STARTER" as SubscriptionPlan,
        category: "advanced",
      },
      {
        key: this.FEATURE_FLAGS.BATCH_SCHEDULING,
        name: "Batch Scheduling",
        description: "Schedule payment batches for future processing",
        defaultEnabled: false,
        requiredTier: "STARTER" as SubscriptionPlan,
        category: "advanced",
      },
      {
        key: this.FEATURE_FLAGS.CSV_IMPORT,
        name: "CSV Import",
        description: "Import payment recipients from CSV files",
        defaultEnabled: false,
        requiredTier: "STARTER" as SubscriptionPlan,
        category: "advanced",
      },

      // Professional tier features
      {
        key: this.FEATURE_FLAGS.ADVANCED_RECONCILIATION,
        name: "Advanced Reconciliation",
        description: "ML-powered fuzzy matching and reconciliation",
        defaultEnabled: false,
        requiredTier: "PROFESSIONAL" as SubscriptionPlan,
        category: "advanced",
      },
      {
        key: this.FEATURE_FLAGS.CUSTOM_REPORTS,
        name: "Custom Reports",
        description: "Create and save custom report templates",
        defaultEnabled: false,
        requiredTier: "PROFESSIONAL" as SubscriptionPlan,
        category: "advanced",
      },
      {
        key: this.FEATURE_FLAGS.API_ACCESS,
        name: "API Access",
        description: "Access to REST API for integrations",
        defaultEnabled: false,
        requiredTier: "PROFESSIONAL" as SubscriptionPlan,
        category: "advanced",
      },
      {
        key: this.FEATURE_FLAGS.APPROVAL_WORKFLOWS,
        name: "Approval Workflows",
        description: "Multi-level approval chains for payments",
        defaultEnabled: false,
        requiredTier: "PROFESSIONAL" as SubscriptionPlan,
        category: "advanced",
      },
      {
        key: this.FEATURE_FLAGS.RECIPIENT_PORTAL,
        name: "Recipient Portal",
        description: "Self-service portal for payment recipients",
        defaultEnabled: false,
        requiredTier: "PROFESSIONAL" as SubscriptionPlan,
        category: "advanced",
      },

      // Enterprise tier features
      {
        key: this.FEATURE_FLAGS.AI_FRAUD_DETECTION,
        name: "AI Fraud Detection",
        description: "Machine learning-powered fraud detection",
        defaultEnabled: false,
        requiredTier: "ENTERPRISE" as SubscriptionPlan,
        category: "enterprise",
      },
      {
        key: this.FEATURE_FLAGS.WHITE_LABEL,
        name: "White Label",
        description: "Full white-label customization",
        defaultEnabled: false,
        requiredTier: "ENTERPRISE" as SubscriptionPlan,
        category: "enterprise",
      },
      {
        key: this.FEATURE_FLAGS.SSO_INTEGRATION,
        name: "SSO Integration",
        description: "Single Sign-On (Google Workspace, Azure AD)",
        defaultEnabled: false,
        requiredTier: "ENTERPRISE" as SubscriptionPlan,
        category: "enterprise",
      },
      {
        key: this.FEATURE_FLAGS.ADVANCED_ANALYTICS,
        name: "Advanced Analytics",
        description: "Predictive analytics and cost optimization",
        defaultEnabled: false,
        requiredTier: "ENTERPRISE" as SubscriptionPlan,
        category: "enterprise",
      },
      {
        key: this.FEATURE_FLAGS.CUSTOM_INTEGRATIONS,
        name: "Custom Integrations",
        description: "Build and deploy custom integrations",
        defaultEnabled: false,
        requiredTier: "ENTERPRISE" as SubscriptionPlan,
        category: "enterprise",
      },

      // Beta features
      {
        key: this.FEATURE_FLAGS.WHATSAPP_NOTIFICATIONS,
        name: "WhatsApp Notifications",
        description: "Send payment notifications via WhatsApp",
        defaultEnabled: false,
        rolloutPercent: 0, // Beta - not rolled out yet
        category: "beta",
      },
      {
        key: this.FEATURE_FLAGS.QUICKBOOKS_INTEGRATION,
        name: "QuickBooks Integration",
        description: "Sync transactions with QuickBooks Online",
        defaultEnabled: false,
        rolloutPercent: 0,
        category: "beta",
      },
      {
        key: this.FEATURE_FLAGS.MOBILE_APP,
        name: "Mobile App",
        description: "Native iOS and Android apps",
        defaultEnabled: false,
        rolloutPercent: 0,
        category: "beta",
      },
    ];

    for (const flagDef of flagDefs) {
      await this.createOrUpdateFlag(flagDef.key, {
        name: flagDef.name,
        description: flagDef.description,
        defaultEnabled: flagDef.defaultEnabled,
        rolloutPercent:
          "rolloutPercent" in flagDef ? flagDef.rolloutPercent : 0,
        requiredTier:
          "requiredTier" in flagDef ? flagDef.requiredTier : undefined,
        category: flagDef.category,
      });
    }

    logger.info("Default feature flags initialized", {
      count: flagDefs.length,
    });
  }

  /**
   * Refresh cache if needed
   */
  private async refreshCacheIfNeeded(): Promise<void> {
    const now = Date.now();
    if (now - this.lastCacheRefresh > this.CACHE_TTL) {
      await this.refreshCache();
    }
  }

  /**
   * Refresh flag cache from database
   */
  private async refreshCache(): Promise<void> {
    try {
      const flags = await this.db.featureFlag.findMany({
        include: {
          overrides: true,
        },
      });

      this.flagCache.clear();
      flags.forEach((flag) => {
        this.flagCache.set(flag.key, flag as FeatureFlagWithOverrides);
      });

      this.lastCacheRefresh = Date.now();

      logger.debug("Feature flag cache refreshed", {
        count: flags.length,
      });
    } catch (error) {
      logger.error("Error refreshing feature flag cache", { error });
      // Keep using old cache if refresh fails
    }
  }

  /**
   * Check if organization tier is eligible for feature tier
   */
  private isTierEligible(
    orgTier: SubscriptionPlan,
    requiredTier: SubscriptionPlan,
  ): boolean {
    const tierHierarchy = {
      FREE: 0,
      STARTER: 1,
      PROFESSIONAL: 2,
      ENTERPRISE: 3,
    };

    return tierHierarchy[orgTier] >= tierHierarchy[requiredTier];
  }

  /**
   * Hash organization/feature for consistent rollout
   * Returns 0-99 for rollout percentage comparison
   */
  private hashRollout(organizationId: string, featureKey: string): number {
    const combined = `${organizationId}-${featureKey}`;
    let hash = 0;

    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return Math.abs(hash) % 100;
  }

  /**
   * Get export of all flags and overrides for audit
   */
  async exportFlags(): Promise<{
    flags: FeatureFlag[];
    overrides: FeatureFlagOverride[];
  }> {
    const flags = await this.db.featureFlag.findMany();
    const overrides = await this.db.featureFlagOverride.findMany();

    return { flags, overrides };
  }
}

// Singleton instance for use across the application
import prisma from "@/config/db";
export const featureFlagService = new FeatureFlagService(prisma);
