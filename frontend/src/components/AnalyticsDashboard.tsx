import React, { useEffect, useState } from "react";
import {
  BarChart3,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Clock,
} from "lucide-react";
import logger from "@/utils/logger";

interface DashboardMetrics {
  totalBatches: number;
  totalPayments: number;
  totalAmount: number;
  successRate: number;
  averageProcessingTime: number;
  batchesByStatus: { [key: string]: number };
  paymentsByStatus: { [key: string]: number };
  topFailureReasons: { reason: string; count: number }[];
}

interface AnalyticsDashboardProps {
  userId: string;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  userId,
}) => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`/api/analytics/metrics?userId=${userId}`);

        if (!response.ok) throw new Error("Failed to fetch metrics");

        const data = await response.json();
        setMetrics(data);
      } catch (err: any) {
        setError(err.message);
        logger.error("Failed to fetch analytics metrics", { error: err });
      } finally {
        setIsLoading(false);
      }
    };

    fetchMetrics();
  }, [userId]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-gray-500">Loading metrics...</div>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="text-red-600 p-4">
        <AlertCircle className="inline mr-2" />
        {error || "Failed to load analytics"}
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <BarChart3 size={32} className="text-blue-600" />
          Analytics Dashboard
        </h1>
        <p className="text-gray-600 mt-2">Last 30 days summary</p>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Total Batches */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-gray-500 text-sm font-medium mb-2">
            Total Batches
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {metrics.totalBatches}
          </div>
          <div className="text-green-600 text-sm mt-2 flex items-center gap-1">
            <TrendingUp size={16} />
            Active processing
          </div>
        </div>

        {/* Total Payments */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-gray-500 text-sm font-medium mb-2">
            Total Payments
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {metrics.totalPayments}
          </div>
          <div className="text-blue-600 text-sm mt-2">
            {Math.round((metrics.totalAmount / metrics.totalPayments) * 100) /
              100}{" "}
            MWK avg
          </div>
        </div>

        {/* Success Rate */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-gray-500 text-sm font-medium mb-2">
            Success Rate
          </div>
          <div className="text-3xl font-bold text-green-600">
            {metrics.successRate.toFixed(1)}%
          </div>
          <div className="text-green-600 text-sm mt-2 flex items-center gap-1">
            <CheckCircle size={16} />
            On track
          </div>
        </div>

        {/* Avg Processing Time */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-gray-500 text-sm font-medium mb-2">
            Avg Processing Time
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {metrics.averageProcessingTime.toFixed(1)}
          </div>
          <div className="text-gray-600 text-sm mt-2 flex items-center gap-1">
            <Clock size={16} />
            minutes
          </div>
        </div>
      </div>

      {/* Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Batches by Status */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Batches by Status
          </h3>
          <div className="space-y-3">
            {Object.entries(metrics.batchesByStatus).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between">
                <span className="text-gray-600">{status}</span>
                <div className="flex items-center gap-3">
                  <div className="w-32 bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-full rounded-full ${
                        status === "DRAFT"
                          ? "bg-gray-500"
                          : status === "UPLOADED"
                            ? "bg-blue-500"
                            : status === "PROCESSING"
                              ? "bg-yellow-500"
                              : status === "COMPLETED"
                                ? "bg-green-500"
                                : "bg-red-500"
                      }`}
                      style={{
                        width: `${(count / metrics.totalBatches) * 100}%`,
                      }}
                    ></div>
                  </div>
                  <span className="font-semibold text-gray-900 w-8 text-right">
                    {count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Payments by Status */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Payments by Status
          </h3>
          <div className="space-y-3">
            {Object.entries(metrics.paymentsByStatus).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between">
                <span className="text-gray-600">{status}</span>
                <div className="flex items-center gap-3">
                  <div className="w-32 bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-full rounded-full ${
                        status === "PENDING"
                          ? "bg-yellow-500"
                          : status === "CONFIRMED"
                            ? "bg-green-500"
                            : "bg-red-500"
                      }`}
                      style={{
                        width: `${(count / metrics.totalPayments) * 100}%`,
                      }}
                    ></div>
                  </div>
                  <span className="font-semibold text-gray-900 w-8 text-right">
                    {count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Failure Reasons */}
      {metrics.topFailureReasons.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <AlertCircle size={20} className="text-red-600" />
            Top Failure Reasons
          </h3>
          <div className="space-y-2">
            {metrics.topFailureReasons.map((reason, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-red-50 rounded"
              >
                <span className="text-gray-700">{reason.reason}</span>
                <span className="font-semibold text-red-600">
                  {reason.count} occurrences
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
