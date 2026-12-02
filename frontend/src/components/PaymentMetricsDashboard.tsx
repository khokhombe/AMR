import { useEffect, useState } from "react";
import {
  ArrowRightLeft,
  TrendingUp,
  AlertTriangle,
  DollarSign,
} from "lucide-react";
import { apiClient } from "@/services/api-client";

interface PaymentMetrics {
  totalPayments: number;
  totalAmount: number;
  successRate: number;
  averageProcessingTime: number;
  fraudDetectionRate: number;
  providerDistribution: Record<string, number>;
  todayVsYesterday: {
    today: number;
    yesterday: number;
    trend: number;
  };
}

export default function PaymentMetricsDashboard() {
  const [metrics, setMetrics] = useState<PaymentMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        setLoading(true);
        const data = await apiClient.getPaymentMetrics();
        setMetrics(data);
        setError(null);
      } catch (err: any) {
        console.error("Error fetching payment metrics:", err);
        setError("Failed to load payment metrics");
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-xl shadow-lg p-6 h-32"></div>
        ))}
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="bg-red-50 border border-red-300 rounded-xl shadow-lg p-6 text-red-900">
        {error || "Failed to load metrics"}
      </div>
    );
  }

  const MetricCard = ({
    icon,
    title,
    value,
    unit = "",
    trend,
    color = "blue",
  }: {
    icon: React.ReactNode;
    title: string;
    value: string | number;
    unit?: string;
    trend?: number;
    color?: "blue" | "green" | "red" | "purple";
  }) => {
    const colorMap = {
      blue: {
        bg: "bg-blue-50",
        border: "border-blue-300",
        icon: "text-blue-600",
        badge: "bg-blue-100 text-blue-800",
      },
      green: {
        bg: "bg-green-50",
        border: "border-green-300",
        icon: "text-green-600",
        badge: "bg-green-100 text-green-800",
      },
      red: {
        bg: "bg-red-50",
        border: "border-red-300",
        icon: "text-red-600",
        badge: "bg-red-100 text-red-800",
      },
      purple: {
        bg: "bg-purple-50",
        border: "border-purple-300",
        icon: "text-purple-600",
        badge: "bg-purple-100 text-purple-800",
      },
    };

    const style = colorMap[color];

    return (
      <div
        className={`border rounded-xl shadow-lg p-6 ${style.bg} ${style.border}`}
      >
        <div className="flex items-start justify-between mb-4">
          <div className={`p-3 rounded-lg ${style.icon}`}>{icon}</div>
          {trend !== undefined && (
            <div
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-bold ${
                trend >= 0
                  ? "bg-green-100 text-green-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              <TrendingUp
                className={`w-3 h-3 ${trend < 0 ? "rotate-180" : ""}`}
              />
              {Math.abs(trend)}%
            </div>
          )}
        </div>

        <p className="text-sm text-gray-600 mb-2">{title}</p>
        <p className="text-3xl font-bold text-gray-900">
          {typeof value === "number" ? value.toLocaleString() : value}
          <span className="text-lg ml-1 text-gray-500">{unit}</span>
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Main Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={<ArrowRightLeft className="w-6 h-6" />}
          title="Total Payments"
          value={metrics.totalPayments}
          trend={metrics.todayVsYesterday.trend}
          color="blue"
        />

        <MetricCard
          icon={<DollarSign className="w-6 h-6" />}
          title="Total Amount"
          value={(metrics.totalAmount / 1000000).toFixed(2)}
          unit="M"
          color="green"
        />

        <MetricCard
          icon={<TrendingUp className="w-6 h-6" />}
          title="Success Rate"
          value={metrics.successRate.toFixed(1)}
          unit="%"
          color="purple"
        />

        <MetricCard
          icon={<AlertTriangle className="w-6 h-6" />}
          title="Fraud Rate"
          value={metrics.fraudDetectionRate.toFixed(1)}
          unit="%"
          color="red"
        />
      </div>

      {/* Processing Time & Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Processing Time */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            Average Processing Time
          </h3>
          <div className="flex items-baseline gap-3">
            <p className="text-5xl font-bold text-blue-600">
              {Math.round(metrics.averageProcessingTime)}
            </p>
            <p className="text-gray-600">seconds</p>
          </div>
          <p className="text-xs text-gray-500 mt-4">
            Time from initiation to confirmation
          </p>
        </div>

        {/* Provider Distribution */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            Provider Distribution
          </h3>
          <div className="space-y-3">
            {Object.entries(metrics.providerDistribution).map(
              ([provider, count]) => {
                const total = Object.values(
                  metrics.providerDistribution,
                ).reduce((a, b) => a + b, 0);
                const percentage = ((count / total) * 100).toFixed(0);

                return (
                  <div key={provider}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-700">
                        {provider}
                      </span>
                      <span className="text-sm font-bold text-gray-900">
                        {percentage}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-gradient-to-r from-blue-500 to-blue-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                );
              },
            )}
          </div>
        </div>
      </div>

      {/* Today vs Yesterday Comparison */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <h3 className="text-lg font-bold text-gray-900 mb-6">
          Today vs Yesterday
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className="text-sm text-gray-600 mb-2">Today</p>
            <p className="text-4xl font-bold text-gray-900">
              {metrics.todayVsYesterday.today}
            </p>
            <p className="text-xs text-gray-500 mt-2">payments processed</p>
          </div>

          <div>
            <p className="text-sm text-gray-600 mb-2">Yesterday</p>
            <p className="text-4xl font-bold text-gray-500">
              {metrics.todayVsYesterday.yesterday}
            </p>
            <p className="text-xs text-gray-500 mt-2">payments processed</p>
          </div>
        </div>

        {/* Trend Bar */}
        <div className="mt-6">
          <div className="flex items-center gap-4">
            <div className="flex-1 h-3 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-green-500 to-green-600 rounded-full"
                style={{
                  width: `${Math.min(
                    (metrics.todayVsYesterday.today /
                      (metrics.todayVsYesterday.yesterday || 1)) *
                      100,
                    100,
                  )}%`,
                }}
              ></div>
            </div>
            <div
              className={`text-sm font-bold ${
                metrics.todayVsYesterday.trend >= 0
                  ? "text-green-600"
                  : "text-red-600"
              }`}
            >
              {metrics.todayVsYesterday.trend >= 0 ? "+" : ""}
              {metrics.todayVsYesterday.trend}%
            </div>
          </div>
        </div>
      </div>

      {/* Last Updated */}
      <div className="text-xs text-gray-500 text-right">
        Last updated: {new Date().toLocaleTimeString()}
      </div>
    </div>
  );
}
