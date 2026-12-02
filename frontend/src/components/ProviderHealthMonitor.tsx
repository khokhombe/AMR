import { useEffect, useState } from "react";
import { Activity, CheckCircle2, AlertTriangle, Clock } from "lucide-react";
import { apiClient } from "@/services/api-client";

interface Provider {
  id: string;
  name: string;
  type: string;
  healthStatus: "HEALTHY" | "DEGRADED" | "OFFLINE";
  lastHealthCheck: string;
  isDefault: boolean;
  enabled: boolean;
}

export default function ProviderHealthMonitor() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState<Set<string>>(new Set());

  const fetchProviders = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getAllProviders();
      setProviders(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err: any) {
      console.error("Error fetching providers:", err);
      setError("Failed to load providers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProviders();
    const interval = setInterval(fetchProviders, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleHealthCheck = async (providerId: string) => {
    try {
      setChecking((prev) => new Set([...prev, providerId]));
      await apiClient.checkProviderHealth(providerId);
      await fetchProviders();
    } catch (err: any) {
      setError("Failed to check provider health");
    } finally {
      setChecking((prev) => {
        const newSet = new Set(prev);
        newSet.delete(providerId);
        return newSet;
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "HEALTHY":
        return {
          bg: "bg-green-50",
          border: "border-green-300",
          badge: "bg-green-100 text-green-800",
          icon: "text-green-600",
        };
      case "DEGRADED":
        return {
          bg: "bg-yellow-50",
          border: "border-yellow-300",
          badge: "bg-yellow-100 text-yellow-800",
          icon: "text-yellow-600",
        };
      case "OFFLINE":
        return {
          bg: "bg-red-50",
          border: "border-red-300",
          badge: "bg-red-100 text-red-800",
          icon: "text-red-600",
        };
      default:
        return {
          bg: "bg-gray-50",
          border: "border-gray-300",
          badge: "bg-gray-100 text-gray-800",
          icon: "text-gray-600",
        };
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "HEALTHY":
        return <CheckCircle2 className="w-6 h-6" />;
      case "DEGRADED":
        return <AlertTriangle className="w-6 h-6" />;
      case "OFFLINE":
        return <AlertTriangle className="w-6 h-6" />;
      default:
        return <Activity className="w-6 h-6" />;
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 bg-gray-100 rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Activity className="w-6 h-6 text-green-600" />
          <h3 className="text-lg font-bold text-gray-900">Provider Health</h3>
          <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-semibold">
            {providers.length}
          </span>
        </div>
        <button
          onClick={fetchProviders}
          className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors text-sm font-medium"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Providers Grid */}
      {providers.length === 0 ? (
        <div className="text-center py-12">
          <Activity className="w-12 h-12 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-500">No providers configured</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {providers.map((provider) => {
            const colors = getStatusColor(provider.healthStatus);
            const isChecking = checking.has(provider.id);

            return (
              <div
                key={provider.id}
                className={`border rounded-lg p-4 ${colors.bg} ${colors.border}`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h4 className="font-bold text-gray-900">{provider.name}</h4>
                    <p className="text-xs text-gray-600">
                      {provider.type}
                      {provider.isDefault && " • Default"}
                    </p>
                  </div>
                  <div className={`${colors.icon}`}>
                    {getStatusIcon(provider.healthStatus)}
                  </div>
                </div>

                {/* Status Badge */}
                <div className="mb-3">
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${colors.badge}`}
                  >
                    {provider.healthStatus}
                  </span>
                </div>

                {/* Status Indicator */}
                <div className="flex items-center gap-2 mb-3">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      provider.healthStatus === "HEALTHY"
                        ? "bg-green-600"
                        : provider.healthStatus === "DEGRADED"
                          ? "bg-yellow-600"
                          : "bg-red-600"
                    }`}
                  ></div>
                  <span className="text-xs text-gray-600">
                    {provider.enabled ? "Accepting requests" : "Disabled"}
                  </span>
                </div>

                {/* Last Health Check */}
                <div className="flex items-center gap-2 text-xs text-gray-600 mb-4 pb-4 border-t border-current border-opacity-20">
                  <Clock className="w-3 h-3" />
                  <span>
                    Last check:{" "}
                    {new Date(provider.lastHealthCheck).toLocaleTimeString()}
                  </span>
                </div>

                {/* Health Check Button */}
                <button
                  onClick={() => handleHealthCheck(provider.id)}
                  disabled={isChecking}
                  className="w-full px-3 py-2 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm transition-colors border border-current border-opacity-20"
                >
                  {isChecking ? "Checking..." : "Check Health"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Stats */}
      {providers.length > 0 && (
        <div className="mt-6 pt-6 border-t border-gray-200">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-gray-500 uppercase">Healthy</p>
              <p className="text-xl font-bold text-green-600">
                {providers.filter((p) => p.healthStatus === "HEALTHY").length}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Degraded</p>
              <p className="text-xl font-bold text-yellow-600">
                {providers.filter((p) => p.healthStatus === "DEGRADED").length}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Offline</p>
              <p className="text-xl font-bold text-red-600">
                {providers.filter((p) => p.healthStatus === "OFFLINE").length}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
