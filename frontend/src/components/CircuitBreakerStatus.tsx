import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { apiClient } from "@/services/api-client";

interface CircuitBreakerStatus {
  state: "CLOSED" | "OPEN" | "HALF_OPEN" | "UNKNOWN";
  canRequest: boolean;
  successCount: number;
  failureCount: number;
  lastFailureTime?: string;
  nextRetryTime?: string;
}

interface CircuitBreakerWidgetProps {
  providerId?: string;
}

export default function CircuitBreakerStatus({
  providerId = "airtel",
}: CircuitBreakerWidgetProps) {
  const [status, setStatus] = useState<CircuitBreakerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getCircuitBreakerStatus(providerId);
      setStatus(data || null);
      setError(null);
    } catch (err: any) {
      console.error("Error fetching circuit breaker status:", err);
      setError("Failed to load circuit breaker status");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [providerId]);

  const handleReset = async () => {
    try {
      setResetting(true);
      await apiClient.resetCircuitBreaker(providerId);
      await fetchStatus();
    } catch (err: any) {
      setError("Failed to reset circuit breaker");
    } finally {
      setResetting(false);
    }
  };

  const getStateColor = (state: string) => {
    switch (state) {
      case "CLOSED":
        return {
          bg: "bg-green-50",
          border: "border-green-300",
          text: "text-green-900",
          badge: "bg-green-100 text-green-800",
          icon: "text-green-600",
        };
      case "OPEN":
        return {
          bg: "bg-red-50",
          border: "border-red-300",
          text: "text-red-900",
          badge: "bg-red-100 text-red-800",
          icon: "text-red-600",
        };
      case "HALF_OPEN":
        return {
          bg: "bg-yellow-50",
          border: "border-yellow-300",
          text: "text-yellow-900",
          badge: "bg-yellow-100 text-yellow-800",
          icon: "text-yellow-600",
        };
      default:
        return {
          bg: "bg-gray-50",
          border: "border-gray-300",
          text: "text-gray-900",
          badge: "bg-gray-100 text-gray-800",
          icon: "text-gray-600",
        };
    }
  };

  const getStateDescription = (state: string) => {
    switch (state) {
      case "CLOSED":
        return "All requests flowing normally";
      case "OPEN":
        return "Provider is down, requests blocked";
      case "HALF_OPEN":
        return "Testing provider recovery";
      default:
        return "Unknown state";
    }
  };

  const colors = getStateColor(status?.state || "UNKNOWN");

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
        <div className="h-32 bg-gray-100 rounded"></div>
      </div>
    );
  }

  return (
    <div
      className={`border rounded-xl shadow-lg p-6 ${colors.bg} ${colors.border}`}
    >
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Activity className={`w-6 h-6 ${colors.icon}`} />
          <div>
            <h3 className={`font-bold text-lg ${colors.text}`}>
              Circuit Breaker
            </h3>
            <p className="text-sm opacity-70">{providerId.toUpperCase()}</p>
          </div>
        </div>
        <button
          onClick={handleReset}
          disabled={resetting || status?.state === "CLOSED"}
          className="p-2 rounded-lg bg-white hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          title="Reset circuit breaker"
        >
          <RotateCcw className={`w-5 h-5 ${colors.icon}`} />
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mb-4 text-sm">
          {error}
        </div>
      )}

      {status && (
        <div className="space-y-4">
          {/* State Display */}
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <span
                className={`inline-block px-4 py-2 rounded-full font-bold ${colors.badge}`}
              >
                {status.state}
              </span>
              <p className="text-sm mt-2 opacity-75">
                {getStateDescription(status.state)}
              </p>
            </div>

            {status.state === "CLOSED" ? (
              <CheckCircle2 className={`w-12 h-12 ${colors.icon}`} />
            ) : status.state === "OPEN" ? (
              <AlertTriangle className={`w-12 h-12 ${colors.icon}`} />
            ) : (
              <Activity className={`w-12 h-12 ${colors.icon} animate-spin`} />
            )}
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-2 gap-4 bg-white/50 rounded-lg p-4">
            <div>
              <p className="text-xs opacity-60 uppercase tracking-wide">
                Successes
              </p>
              <p className="text-2xl font-bold text-green-600">
                {status.successCount || 0}
              </p>
            </div>
            <div>
              <p className="text-xs opacity-60 uppercase tracking-wide">
                Failures
              </p>
              <p className="text-2xl font-bold text-red-600">
                {status.failureCount || 0}
              </p>
            </div>
          </div>

          {/* Request Status */}
          <div
            className={`rounded-lg p-3 flex items-center gap-2 ${
              status.canRequest ? "bg-green-100" : "bg-red-100"
            }`}
          >
            <div
              className={`w-3 h-3 rounded-full ${
                status.canRequest ? "bg-green-600" : "bg-red-600"
              }`}
            ></div>
            <span
              className={`text-sm font-medium ${
                status.canRequest ? "text-green-900" : "text-red-900"
              }`}
            >
              {status.canRequest ? "Accepting requests" : "Rejecting requests"}
            </span>
          </div>

          {/* Timestamps */}
          {status.lastFailureTime && (
            <div className="text-xs opacity-60">
              <p className="font-semibold mb-1">Last Failure</p>
              <p>{new Date(status.lastFailureTime).toLocaleString()}</p>
            </div>
          )}

          {status.nextRetryTime && status.state === "OPEN" && (
            <div className="text-xs opacity-60">
              <p className="font-semibold mb-1">Next Retry</p>
              <p>{new Date(status.nextRetryTime).toLocaleString()}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
