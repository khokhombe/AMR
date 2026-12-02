import { useState, useEffect, useCallback } from "react";
import { api } from "../services/api-client";

/**
 * useFeatureFlag Hook
 *
 * Checks if a feature flag is enabled for the current user/organization
 *
 * Usage:
 * const isAIEnabled = useFeatureFlag('ai_fraud_detection');
 *
 * if (isAIEnabled) {
 *   return <AIFraudDetectionComponent />;
 * }
 */

interface UseFeatureFlagOptions {
  userId?: string;
  skipCache?: boolean;
}

// In-memory cache for feature flag checks
const featureFlagCache = new Map<
  string,
  { value: boolean; timestamp: number }
>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export const useFeatureFlag = (
  featureKey: string,
  options?: UseFeatureFlagOptions,
): boolean => {
  const [isEnabled, setIsEnabled] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const checkFeature = useCallback(async () => {
    try {
      setIsLoading(true);

      // Check cache first
      const cached = featureFlagCache.get(featureKey);
      if (
        cached &&
        Date.now() - cached.timestamp < CACHE_TTL &&
        !options?.skipCache
      ) {
        setIsEnabled(cached.value);
        setIsLoading(false);
        return;
      }

      // Request from API
      const response = await api.post("/feature-flags/check", {
        featureKey,
        userId: options?.userId,
      });

      if (response.success && response.data) {
        const enabled = response.data.enabled;
        setIsEnabled(enabled);

        // Cache the result
        featureFlagCache.set(featureKey, {
          value: enabled,
          timestamp: Date.now(),
        });
      } else {
        // Default to false if check fails
        setIsEnabled(false);
      }

      setError(null);
    } catch (err) {
      console.error(`Failed to check feature flag: ${featureKey}`, err);
      setError(err instanceof Error ? err : new Error("Unknown error"));
      // Default to false on error
      setIsEnabled(false);
    } finally {
      setIsLoading(false);
    }
  }, [featureKey, options?.userId, options?.skipCache]);

  useEffect(() => {
    checkFeature();
  }, [checkFeature]);

  return isEnabled;
};

/**
 * useAllFeatureFlags Hook
 *
 * Get all available feature flags
 *
 * Usage:
 * const { flags, isLoading } = useAllFeatureFlags();
 */

interface FeatureFlagInfo {
  id: string;
  key: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
  rolloutPercent: number;
  requiredTier: string | null;
  category: string;
  enabled?: boolean;
}

export const useAllFeatureFlags = () => {
  const [flags, setFlags] = useState<FeatureFlagInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchFlags = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await api.get("/feature-flags");

      if (response.success && Array.isArray(response.data)) {
        setFlags(response.data);
      } else {
        setFlags([]);
      }

      setError(null);
    } catch (err) {
      console.error("Failed to fetch feature flags", err);
      setError(err instanceof Error ? err : new Error("Unknown error"));
      setFlags([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFlags();
  }, [fetchFlags]);

  const refetch = useCallback(() => {
    // Clear cache for all flags
    featureFlagCache.clear();
    fetchFlags();
  }, [fetchFlags]);

  return {
    flags,
    isLoading,
    error,
    refetch,
  };
};

/**
 * useFeatureFlagOverride Hook
 *
 * Set or remove a feature flag override for an organization or user
 * (Admin only)
 */

interface SetOverrideParams {
  flagKey: string;
  enabled: boolean;
  organizationId?: string;
  userId?: string;
  reason?: string;
}

export const useFeatureFlagOverride = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const setOverride = useCallback(async (params: SetOverrideParams) => {
    try {
      setIsLoading(true);

      const response = await api.post(
        `/feature-flags/${params.flagKey}/override`,
        {
          enabled: params.enabled,
          organizationId: params.organizationId,
          userId: params.userId,
          reason: params.reason,
        },
      );

      if (response.success) {
        // Clear cache
        featureFlagCache.clear();
        setError(null);
        return response.data;
      } else {
        throw new Error(response.error || "Failed to set override");
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Unknown error");
      setError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    setOverride,
    isLoading,
    error,
  };
};

/**
 * useOrgFeatureFlags Hook
 *
 * Get all feature flag overrides for an organization
 */

export const useOrgFeatureFlags = (organizationId: string) => {
  const [overrides, setOverrides] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchOverrides = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await api.get(
        `/feature-flags/organizations/${organizationId}`,
      );

      if (response.success && Array.isArray(response.data)) {
        setOverrides(response.data);
      } else {
        setOverrides([]);
      }

      setError(null);
    } catch (err) {
      console.error("Failed to fetch organization feature flags", err);
      setError(err instanceof Error ? err : new Error("Unknown error"));
      setOverrides([]);
    } finally {
      setIsLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    if (organizationId) {
      fetchOverrides();
    }
  }, [organizationId, fetchOverrides]);

  return {
    overrides,
    isLoading,
    error,
    refetch: fetchOverrides,
  };
};

/**
 * Feature flag constants for easy reference
 */

export const FEATURE_FLAGS = {
  // Core features (FREE tier)
  PAYMENTS_SEND: "payments_send",
  PAYMENTS_VIEW: "payments_view",
  BASIC_REPORTS: "basic_reports",

  // Starter tier
  MULTI_PROVIDER: "multi_provider",
  BATCH_SCHEDULING: "batch_scheduling",
  CSV_IMPORT: "csv_import",

  // Professional tier
  ADVANCED_RECONCILIATION: "advanced_reconciliation",
  CUSTOM_REPORTS: "custom_reports",
  API_ACCESS: "api_access",
  APPROVAL_WORKFLOWS: "approval_workflows",
  RECIPIENT_PORTAL: "recipient_portal",

  // Enterprise tier
  AI_FRAUD_DETECTION: "ai_fraud_detection",
  WHITE_LABEL: "white_label",
  SSO_INTEGRATION: "sso_integration",
  ADVANCED_ANALYTICS: "advanced_analytics",
  CUSTOM_INTEGRATIONS: "custom_integrations",

  // Beta
  WHATSAPP_NOTIFICATIONS: "whatsapp_notifications",
  QUICKBOOKS_INTEGRATION: "quickbooks_integration",
  MOBILE_APP: "mobile_app",
} as const;

/**
 * Usage examples:
 *
 * // Check a single feature
 * const isAIEnabled = useFeatureFlag(FEATURE_FLAGS.AI_FRAUD_DETECTION);
 *
 * // Get all features
 * const { flags } = useAllFeatureFlags();
 *
 * // Set an override (admin)
 * const { setOverride } = useFeatureFlagOverride();
 * await setOverride({
 *   flagKey: FEATURE_FLAGS.AI_FRAUD_DETECTION,
 *   enabled: true,
 *   organizationId: 'org-123',
 *   reason: 'Testing for pilot customer'
 * });
 */
