import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useCallback } from "react";
import { logger } from "@/utils/logger";

/**
 * White-Label Settings React Hooks
 * Handles fetching and updating white-label/tenant customization
 *
 * Week 4: Multi-Tenancy Hardening
 */

interface Branding {
  logo: string | null;
  favicon: string | null;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  company: {
    name: string | null;
    description: string | null;
  };
  email: {
    supportAddress: string | null;
    senderName: string | null;
  };
  ui: {
    hideMMOPBranding: boolean;
    footerText: string | null;
  };
}

interface WhiteLabelSettings {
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
  createdAt: string;
  updatedAt: string;
}

interface WhiteLabelUpdate {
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

/**
 * Hook: Fetch white-label settings
 * Used by admin to view and edit settings
 */
export const useWhiteLabelSettings = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["whiteLabelSettings"],
    queryFn: async () => {
      const response = await fetch("/api/white-label", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (!response.ok) throw new Error("Failed to fetch settings");
      return response.json() as Promise<WhiteLabelSettings>;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });

  return {
    settings: data || null,
    isLoading,
    error,
    refetch,
  };
};

/**
 * Hook: Fetch branding for frontend
 * Used by components to apply branding
 */
export const useBranding = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["branding"],
    queryFn: async () => {
      const response = await fetch("/api/white-label/branding", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (!response.ok) throw new Error("Failed to fetch branding");
      return response.json() as Promise<Branding>;
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
    retry: 1,
  });

  return {
    branding: data || getDefaultBranding(),
    isLoading,
    error,
  };
};

/**
 * Hook: Fetch CSS overrides
 * Used to dynamically load custom CSS
 */
export const useCustomCSS = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["customCSS"],
    queryFn: async () => {
      const response = await fetch("/api/white-label/css", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (!response.ok) throw new Error("Failed to fetch CSS");
      return response.text();
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  return {
    css: data || null,
    isLoading,
    error,
  };
};

/**
 * Hook: Update white-label settings
 * Admin only
 */
export const useUpdateWhiteLabelSettings = () => {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const update = useCallback(
    async (data: WhiteLabelUpdate) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/white-label", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to update settings");
        }

        const updated = await response.json();

        // Invalidate related queries
        queryClient.invalidateQueries({ queryKey: ["whiteLabelSettings"] });
        queryClient.invalidateQueries({ queryKey: ["branding"] });
        queryClient.invalidateQueries({ queryKey: ["customCSS"] });

        logger.info("White-label settings updated", { updated });
        return updated;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
        logger.error("Failed to update white-label settings", {
          error: message,
        });
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [queryClient],
  );

  return { update, isLoading, error };
};

/**
 * Hook: Create white-label settings
 * Admin only
 */
export const useCreateWhiteLabelSettings = () => {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const create = useCallback(
    async (data: WhiteLabelUpdate) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/white-label", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to create settings");
        }

        const created = await response.json();

        // Invalidate queries
        queryClient.invalidateQueries({ queryKey: ["whiteLabelSettings"] });
        queryClient.invalidateQueries({ queryKey: ["branding"] });
        queryClient.invalidateQueries({ queryKey: ["customCSS"] });

        logger.info("White-label settings created", { created });
        return created;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
        logger.error("Failed to create white-label settings", {
          error: message,
        });
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [queryClient],
  );

  return { create, isLoading, error };
};

/**
 * Hook: Verify custom domain
 * Admin only
 */
export const useVerifyCustomDomain = () => {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const verify = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/white-label/verify-domain", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to verify domain");
      }

      const result = await response.json();

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ["whiteLabelSettings"] });

      logger.info("Custom domain verified", { result });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
      logger.error("Failed to verify domain", { error: message });
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [queryClient]);

  return { verify, isLoading, error };
};

/**
 * Hook: Delete white-label settings
 * Admin only - revert to defaults
 */
export const useDeleteWhiteLabelSettings = () => {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const deleteSettings = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/white-label", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete settings");
      }

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ["whiteLabelSettings"] });
      queryClient.invalidateQueries({ queryKey: ["branding"] });
      queryClient.invalidateQueries({ queryKey: ["customCSS"] });

      logger.info("White-label settings deleted");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
      logger.error("Failed to delete white-label settings", { error: message });
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [queryClient]);

  return { deleteSettings, isLoading, error };
};

// ============================================================================
// HELPERS
// ============================================================================

function getDefaultBranding(): Branding {
  return {
    logo: null,
    favicon: null,
    colors: {
      primary: "#0066cc",
      secondary: "#f0f0f0",
      accent: "#00cc00",
    },
    company: {
      name: null,
      description: null,
    },
    email: {
      supportAddress: null,
      senderName: "Mobile Money Operations",
    },
    ui: {
      hideMMOPBranding: false,
      footerText: null,
    },
  };
}
