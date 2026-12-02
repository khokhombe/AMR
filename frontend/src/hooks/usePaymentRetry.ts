/**
 * usePaymentRetry - Custom React Hook
 * Manages payment retry operations and state
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";
import { Toast } from "@/components/ui/Toast";

interface RetryConfig {
  maxRetries?: number;
  strategy?: "exponential" | "linear" | "fixed";
}

interface RetryStats {
  totalPayments: number;
  pendingRetries: number;
  deadLettered: number;
  successRate: number;
}

export const usePaymentRetry = (paymentId?: string) => {
  const queryClient = useQueryClient();

  // Fetch retry history for a specific payment
  const retryHistory = useQuery(
    ["payment-retry-history", paymentId],
    () => apiClient.get(`/payments/${paymentId}/retry-history`),
    {
      enabled: !!paymentId,
      refetchInterval: 10000,
    },
  );

  // Fetch pending retries (admin)
  const pendingRetries = useQuery(
    ["payment-retry-pending"],
    () => apiClient.get("/payments/retry/pending"),
    {
      refetchInterval: 30000,
    },
  );

  // Fetch dead-lettered payments (admin)
  const deadLettered = useQuery(
    ["payment-retry-dead-letter"],
    () => apiClient.get("/payments/retry/dead-letter"),
    {
      refetchInterval: 30000,
    },
  );

  // Fetch retry stats for dashboard
  const stats = useQuery(["retry-stats"], () => apiClient.get("/retry-stats"), {
    refetchInterval: 60000,
  });

  // Manual retry mutation
  const scheduleRetry = useMutation(
    (variables: { paymentId: string; config?: RetryConfig }) =>
      apiClient.post(`/payments/${variables.paymentId}/retry`, {
        maxRetries: variables.config?.maxRetries || 3,
        strategy: variables.config?.strategy || "exponential",
      }),
    {
      onSuccess: () => {
        Toast.success("Retry scheduled successfully");
        queryClient.invalidateQueries(["payment-retry-history", paymentId]);
        queryClient.invalidateQueries(["payment-retry-pending"]);
      },
      onError: (error: any) => {
        Toast.error(error.response?.data?.error || "Failed to schedule retry");
      },
    },
  );

  // Dead-letter recovery mutation
  const recoverDeadLetter = useMutation(
    (variables: { paymentId: string; reason: string }) =>
      apiClient.post(`/payments/${variables.paymentId}/dead-letter/recover`, {
        reason: variables.reason,
      }),
    {
      onSuccess: () => {
        Toast.success("Payment recovered successfully");
        queryClient.invalidateQueries(["payment-retry-dead-letter"]);
        queryClient.invalidateQueries(["payment-retry-history", paymentId]);
      },
      onError: (error: any) => {
        Toast.error(error.response?.data?.error || "Failed to recover payment");
      },
    },
  );

  // Fallback provider recovery mutation
  const attemptFallbackRecovery = useMutation(
    (variables: { paymentId: string; fallbackProviderId: string }) =>
      apiClient.post(`/payments/${variables.paymentId}/fallback-recovery`, {
        fallbackProviderId: variables.fallbackProviderId,
      }),
    {
      onSuccess: () => {
        Toast.success("Fallback recovery initiated");
        queryClient.invalidateQueries(["payment-retry-history", paymentId]);
        queryClient.invalidateQueries(["payment-retry-pending"]);
      },
      onError: (error: any) => {
        Toast.error(
          error.response?.data?.error || "Failed to initiate fallback recovery",
        );
      },
    },
  );

  return {
    // Queries
    retryHistory: retryHistory.data?.retryHistory || [],
    retryHistoryIsLoading: retryHistory.isLoading,
    retryHistoryError: retryHistory.error,

    pendingRetries: pendingRetries.data?.pendingRetries || [],
    pendingRetriesCount: pendingRetries.data?.count || 0,
    pendingRetriesIsLoading: pendingRetries.isLoading,

    deadLettered: deadLettered.data?.deadLetteredPayments || [],
    deadLetteredCount: deadLettered.data?.count || 0,
    deadLetteredIsLoading: deadLettered.isLoading,

    stats: stats.data?.stats as RetryStats | undefined,
    statsIsLoading: stats.isLoading,

    // Mutations
    scheduleRetry: (config?: RetryConfig) =>
      paymentId && scheduleRetry.mutate({ paymentId, config }),
    scheduleRetryLoading: scheduleRetry.isLoading,

    recoverDeadLetter: (reason: string) =>
      paymentId && recoverDeadLetter.mutate({ paymentId, reason }),
    recoverDeadLetterLoading: recoverDeadLetter.isLoading,

    attemptFallbackRecovery: (fallbackProviderId: string) =>
      paymentId &&
      attemptFallbackRecovery.mutate({ paymentId, fallbackProviderId }),
    attemptFallbackRecoveryLoading: attemptFallbackRecovery.isLoading,
  };
};

/**
 * useRetryStats - Hook for getting retry statistics
 * Useful for admin dashboards
 */
export const useRetryStats = () => {
  const { data, isLoading, error } = useQuery(
    ["retry-stats"],
    () => apiClient.get("/retry-stats"),
    {
      refetchInterval: 60000,
    },
  );

  return {
    stats: data?.stats as RetryStats | undefined,
    isLoading,
    error,
  };
};

/**
 * usePendingRetries - Hook for monitoring pending retries
 * Useful for real-time dashboards
 */
export const usePendingRetries = (refreshInterval = 30000) => {
  const { data, isLoading, error } = useQuery(
    ["payment-retry-pending"],
    () => apiClient.get("/payments/retry/pending"),
    {
      refetchInterval: refreshInterval,
    },
  );

  return {
    payments: data?.pendingRetries || [],
    count: data?.count || 0,
    isLoading,
    error,
  };
};

/**
 * useDeadLetterQueue - Hook for monitoring dead-lettered payments
 * Useful for admin pages
 */
export const useDeadLetterQueue = (refreshInterval = 30000) => {
  const { data, isLoading, error } = useQuery(
    ["payment-retry-dead-letter"],
    () => apiClient.get("/payments/retry/dead-letter"),
    {
      refetchInterval: refreshInterval,
    },
  );

  return {
    payments: data?.deadLetteredPayments || [],
    count: data?.count || 0,
    isLoading,
    error,
  };
};
