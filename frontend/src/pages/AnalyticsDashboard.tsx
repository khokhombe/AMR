import React, { useState, useEffect } from "react";
import { apiClient } from "@/services/api-client";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface DashboardMetrics {
  today: {
    transactions: number;
    successRate: number;
    totalAmount: number;
  };
  last30Days: {
    transactions: number;
    successRate: number;
    totalAmount: number;
  };
  trends: Array<{
    date: string;
    transactions: number;
    successRate: number;
  }>;
  topProducts: Array<{
    name: string;
    value: number;
  }>;
  fraudDetectionAlerts: Array<{
    date: string;
    riskScore: number;
    reason: string;
  }>;
}

export default function AnalyticsDashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("30d");

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getAdminDashboard();
      // Ensure data has the right structure
      if (data && data.today) {
        setMetrics(data);
      } else {
        setError("Invalid data format from server");
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <p className="text-red-600 font-semibold">{error}</p>
          <button
            onClick={() => fetchAnalytics()}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <p className="text-gray-600">No data available</p>
        </div>
      </div>
    );
  }

  const colors = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 bg-gradient-to-r from-blue-50 to-blue-50/50 rounded-2xl p-6 border border-blue-100 shadow-sm">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-4xl font-black text-gray-900 drop-shadow-sm">
                Analytics
              </h1>
              <p className="text-gray-600 font-medium mt-1">
                View your transaction metrics and performance
              </p>
            </div>
            <select
              value={timeRange}
              onChange={(e) =>
                setTimeRange(e.target.value as "7d" | "30d" | "90d")
              }
              className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-gray-900 font-semibold focus:ring-2 focus:ring-blue-500 transition"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl mb-6 shadow-sm">
            {error}
          </div>
        )}

        {metrics && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid md:grid-cols-4 gap-6">
              {/* Today's Transactions */}
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-200 hover:shadow-md transition-all">
                <p className="text-gray-600 text-sm font-semibold mb-2">
                  TODAY'S TRANSACTIONS
                </p>
                <p className="text-3xl font-bold text-blue-600">
                  {metrics.today.transactions.toLocaleString()}
                </p>
                <p className="text-xs text-gray-500 mt-2">Last 24 hours</p>
              </div>

              {/* Today's Success Rate */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <p className="text-gray-600 text-sm font-semibold mb-2">
                  SUCCESS RATE
                </p>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-3xl font-bold text-green-600">
                    {(metrics.today.successRate * 100).toFixed(1)}%
                  </p>
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <svg
                      className="transform -rotate-90 w-16 h-16"
                      viewBox="0 0 64 64"
                    >
                      {/* Background circle */}
                      <circle
                        cx="32"
                        cy="32"
                        r="28"
                        fill="none"
                        stroke="#e5e7eb"
                        strokeWidth="3"
                      />
                      {/* Progress circle */}
                      <circle
                        cx="32"
                        cy="32"
                        r="28"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="3"
                        strokeDasharray={`${2 * Math.PI * 28 * metrics.today.successRate} ${2 * Math.PI * 28}`}
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
                <p className="text-xs text-gray-500 text-center">
                  Success Rate (24h)
                </p>
              </div>

              {/* 30-Day Transactions */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <p className="text-gray-600 text-sm font-semibold mb-2">
                  30-DAY TOTAL
                </p>
                <p className="text-3xl font-bold text-indigo-600">
                  {metrics.last30Days.transactions.toLocaleString()}
                </p>
                <p className="text-xs text-gray-500 mt-2">Total transactions</p>
              </div>

              {/* 30-Day Revenue */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <p className="text-gray-600 text-sm font-semibold mb-2">
                  30-DAY VOLUME
                </p>
                <p className="text-3xl font-bold text-purple-600">
                  MWK {(metrics.last30Days.totalAmount / 1000000).toFixed(1)}M
                </p>
                <p className="text-xs text-gray-500 mt-2">Total amount</p>
              </div>
            </div>

            {/* Charts Grid */}
            <div className="grid md:grid-cols-2 gap-6">
              {/* Transaction Trend */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">
                  Transaction Trend
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={metrics.trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 12 }}
                      angle={-45}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#f9fafb",
                        border: "1px solid #e5e7eb",
                      }}
                    />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="transactions"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      dot={{ fill: "#3B82F6" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Success Rate Trend */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">
                  Success Rate Trend
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={metrics.trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 12 }}
                      angle={-45}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#f9fafb",
                        border: "1px solid #e5e7eb",
                      }}
                      formatter={(value: number) =>
                        `${(value * 100).toFixed(1)}%`
                      }
                    />
                    <Bar
                      dataKey="successRate"
                      fill="#10B981"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Top Products */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">
                  Top Products
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={metrics.topProducts}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {metrics.topProducts.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={colors[index % colors.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Fraud Detection Alerts */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">
                  Fraud Detection Alerts
                </h3>
                {metrics.fraudDetectionAlerts.length > 0 ? (
                  <div className="space-y-3">
                    {metrics.fraudDetectionAlerts
                      .slice(0, 5)
                      .map((alert, idx) => (
                        <div
                          key={idx}
                          className="border-l-4 border-orange-500 bg-orange-50 p-3 rounded"
                        >
                          <p className="text-sm font-semibold text-gray-900">
                            {alert.date}
                          </p>
                          <p className="text-xs text-gray-600">
                            Risk: {(alert.riskScore * 100).toFixed(1)}%
                          </p>
                          <p className="text-xs text-orange-700 mt-1">
                            {alert.reason}
                          </p>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="text-gray-600 text-center py-8">
                    No suspicious activity detected
                  </p>
                )}
              </div>
            </div>

            {/* Summary Table */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">
                Summary Comparison
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">
                        Metric
                      </th>
                      <th className="text-right py-3 px-4 font-semibold text-gray-900">
                        Today
                      </th>
                      <th className="text-right py-3 px-4 font-semibold text-gray-900">
                        Last 30 Days
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-900 font-semibold">
                        Transactions
                      </td>
                      <td className="text-right py-3 px-4 text-gray-600">
                        {metrics.today.transactions.toLocaleString()}
                      </td>
                      <td className="text-right py-3 px-4 text-gray-600">
                        {metrics.last30Days.transactions.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-900 font-semibold">
                        Success Rate
                      </td>
                      <td className="text-right py-3 px-4 text-green-600">
                        {(metrics.today.successRate * 100).toFixed(1)}%
                      </td>
                      <td className="text-right py-3 px-4 text-green-600">
                        {(metrics.last30Days.successRate * 100).toFixed(1)}%
                      </td>
                    </tr>
                    <tr className="hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-900 font-semibold">
                        Total Volume
                      </td>
                      <td className="text-right py-3 px-4 text-gray-600">
                        MWK {metrics.today.totalAmount.toLocaleString()}
                      </td>
                      <td className="text-right py-3 px-4 text-gray-600">
                        MWK {metrics.last30Days.totalAmount.toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
