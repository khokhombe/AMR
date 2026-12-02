import { useEffect, useState } from "react";
import { AlertCircle, TrendingUp } from "lucide-react";
import { apiClient } from "@/services/api-client";

interface FraudAlert {
  id: string;
  amount: number;
  phone: string;
  riskScore: number;
  isFraud: boolean;
  flags: string[];
  timestamp: string;
  provider: string;
}

export default function FraudAlertsWidget() {
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        setLoading(true);
        const data = await apiClient.getAdminAuditLogs({
          type: "FRAUD_DETECTION",
          limit: 10,
        });
        setAlerts(data || []);
        setError(null);
      } catch (err: any) {
        console.error("Error fetching fraud alerts:", err);
        setError("Failed to load fraud alerts");
      } finally {
        setLoading(false);
      }
    };

    fetchAlerts();

    if (!autoRefresh) return;

    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const getRiskColor = (score: number) => {
    if (score >= 75) return "bg-red-100 border-red-300 text-red-900";
    if (score >= 50) return "bg-yellow-100 border-yellow-300 text-yellow-900";
    return "bg-green-100 border-green-300 text-green-900";
  };

  const getRiskLevel = (score: number) => {
    if (score >= 75) return "CRITICAL";
    if (score >= 50) return "WARNING";
    return "OK";
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-gray-100 rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-6 h-6 text-red-600" />
          <h3 className="text-lg font-bold text-gray-900">Fraud Alerts</h3>
          <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-semibold">
            {alerts.length}
          </span>
        </div>
        <button
          onClick={() => setAutoRefresh(!autoRefresh)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            autoRefresh
              ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          {autoRefresh ? "Refresh ON" : "Refresh OFF"}
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {alerts.length === 0 ? (
        <div className="text-center py-8">
          <TrendingUp className="w-12 h-12 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-500">No fraud alerts detected</p>
          <p className="text-gray-400 text-sm">System is operating normally</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.slice(0, 5).map((alert, index) => (
            <div
              key={alert.id || index}
              className={`border rounded-lg p-4 ${getRiskColor(
                alert.riskScore || 0,
              )}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <div className="font-semibold text-sm">
                    {alert.phone || "Unknown Phone"}
                  </div>
                  <div className="text-xs opacity-75 mt-1">
                    Amount: MWK {(alert.amount || 0).toLocaleString()} •{" "}
                    {alert.provider || "N/A"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-lg">
                    {alert.riskScore || 0}
                  </div>
                  <div className="text-xs opacity-75">
                    {getRiskLevel(alert.riskScore || 0)}
                  </div>
                </div>
              </div>

              {alert.flags && alert.flags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {alert.flags.map((flag, i) => (
                    <span
                      key={i}
                      className="text-xs bg-black/10 px-2 py-1 rounded"
                    >
                      {flag}
                    </span>
                  ))}
                </div>
              )}

              <div className="text-xs opacity-50 mt-2">
                {new Date(alert.timestamp).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-500">
          Showing latest {Math.min(5, alerts.length)} of {alerts.length} alerts
        </p>
      </div>
    </div>
  );
}
