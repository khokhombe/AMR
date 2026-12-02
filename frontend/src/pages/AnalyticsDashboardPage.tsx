import { useState, useEffect } from "react";
import {
  BarChart3,
  TrendingUp,
  ArrowRightLeft,
  AlertCircle,
  Calendar,
  Download,
  RefreshCw,
  Loader,
  DollarSign,
} from "lucide-react";
import { PageHeader } from "@/components/PageShell";
import { apiClient } from "@/services/api-client";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface DashboardMetrics {
  totalPayments: number;
  successfulPayments: number;
  failedPayments: number;
  totalAmount: number;
  successRate: number;
  averageTransactionSize: number;
}

interface ChartData {
  name: string;
  value: number;
  amount?: number;
  date?: string;
}

interface ProviderMetrics {
  name: string;
  successRate: number;
  transactionCount: number;
  totalVolume: number;
}

const COLORS = ["#0066cc", "#00cc66", "#ff6600", "#cc0000", "#6600cc"];

export default function AnalyticsDashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [paymentsTrend, setPaymentsTrend] = useState<ChartData[]>([]);
  const [providerComparison, setProviderComparison] = useState<
    ProviderMetrics[]
  >([]);
  const [hourlyBreakdown, setHourlyBreakdown] = useState<ChartData[]>([]);
  const [errorBreakdown, setErrorBreakdown] = useState<ChartData[]>([]);
  const [topRecipients, setTopRecipients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d">("7d");

  useEffect(() => {
    fetchDashboardData();
  }, [dateRange]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await apiClient.get(
        `/analytics/dashboard?range=${dateRange}`,
      );
      const data = response.data;
      setMetrics(data.metrics || null);
      setPaymentsTrend(data.paymentsTrend || []);
      setProviderComparison(data.providerComparison || []);
      setHourlyBreakdown(data.hourlyBreakdown || []);
      setErrorBreakdown(data.errorBreakdown || []);
      setTopRecipients(data.topRecipients || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
        <div className="text-center">
          <Loader className="mx-auto mb-4 h-8 w-8 animate-spin text-primary-600" />
          <p className="text-slate-600">Loading analytics…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics dashboard"
        description="Monitor payments, trends, and provider performance."
        eyebrow="Insights"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={dateRange}
              onChange={(e) =>
                setDateRange(e.target.value as "7d" | "30d" | "90d")
              }
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-700 hover:border-slate-400"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </select>
            <button
              onClick={fetchDashboardData}
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
              title="Refresh data"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
            <button className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-white transition hover:bg-primary-700">
              <Download className="h-4 w-4" />
              Export report
            </button>
          </div>
        }
      />

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
            <div>
              <h3 className="font-medium text-red-900">
                Error loading analytics
              </h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-8">
        {/* Key Metrics */}
        {metrics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="bg-gradient-to-br from-primary-50 to-primary-100 rounded-lg p-6 border border-primary-200">
              <p className="text-primary-600 text-sm font-medium">
                Total Payments
              </p>
              <p className="text-3xl font-bold text-primary-900 mt-2">
                {metrics.totalPayments.toLocaleString()}
              </p>
              <p className="text-primary-700 text-xs mt-2 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                {metrics.successRate.toFixed(1)}% success
              </p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-6 border border-green-200">
              <p className="text-green-600 text-sm font-medium">Successful</p>
              <p className="text-3xl font-bold text-green-900 mt-2">
                {metrics.successfulPayments.toLocaleString()}
              </p>
              <p className="text-green-700 text-xs mt-2">
                {(
                  (metrics.successfulPayments / metrics.totalPayments) *
                  100
                ).toFixed(1)}
                %
              </p>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-6 border border-red-200">
              <p className="text-red-600 text-sm font-medium">Failed</p>
              <p className="text-3xl font-bold text-red-900 mt-2">
                {metrics.failedPayments.toLocaleString()}
              </p>
              <p className="text-red-700 text-xs mt-2">
                {(
                  (metrics.failedPayments / metrics.totalPayments) *
                  100
                ).toFixed(1)}
                %
              </p>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200">
              <p className="text-blue-600 text-sm font-medium">Total Amount</p>
              <p className="text-3xl font-bold text-blue-900 mt-2">
                {(metrics.totalAmount / 1000000).toFixed(1)}M
              </p>
              <p className="text-blue-700 text-xs mt-2">MWK</p>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-6 border border-purple-200">
              <p className="text-purple-600 text-sm font-medium">
                Avg Transaction
              </p>
              <p className="text-3xl font-bold text-purple-900 mt-2">
                {(metrics.averageTransactionSize / 1000).toFixed(0)}K
              </p>
              <p className="text-purple-700 text-xs mt-2">MWK</p>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-6 border border-orange-200">
              <p className="text-orange-600 text-sm font-medium">
                Success Rate
              </p>
              <p className="text-3xl font-bold text-orange-900 mt-2">
                {metrics.successRate.toFixed(1)}%
              </p>
              <p className="text-orange-700 text-xs mt-2">Overall</p>
            </div>
          </div>
        )}

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Payment Trends */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-gray-900">
                Payment Trends
              </h2>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={paymentsTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#f9fafb",
                    border: "1px solid #e5e7eb",
                    borderRadius: "0.5rem",
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#0066cc"
                  name="Payments"
                  strokeWidth={2}
                  dot={{ fill: "#0066cc", r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Provider Comparison */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-gray-900">
                Provider Performance
              </h2>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={providerComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#f9fafb",
                    border: "1px solid #e5e7eb",
                    borderRadius: "0.5rem",
                  }}
                />
                <Legend />
                <Bar
                  dataKey="successRate"
                  fill="#00cc66"
                  name="Success Rate %"
                />
                <Bar
                  dataKey="transactionCount"
                  fill="#0066cc"
                  name="Transaction Count"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Hourly Breakdown */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-primary-600" />
              <h2 className="text-lg font-semibold text-gray-900">
                Hourly Breakdown
              </h2>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={hourlyBreakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#f9fafb",
                    border: "1px solid #e5e7eb",
                    borderRadius: "0.5rem",
                  }}
                />
                <Bar dataKey="value" fill="#0066cc" name="Transactions" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Error Breakdown */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <h2 className="text-lg font-semibold text-gray-900">
                Error Distribution
              </h2>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={errorBreakdown}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {errorBreakdown &&
                    errorBreakdown.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Recipients */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-6">
            <ArrowRightLeft className="w-5 h-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">
              Top Recipients
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left px-4 py-3 text-gray-700 font-medium text-sm">
                    Recipient
                  </th>
                  <th className="text-left px-4 py-3 text-gray-700 font-medium text-sm">
                    Payments
                  </th>
                  <th className="text-left px-4 py-3 text-gray-700 font-medium text-sm">
                    Total Amount
                  </th>
                  <th className="text-left px-4 py-3 text-gray-700 font-medium text-sm">
                    Success Rate
                  </th>
                  <th className="text-left px-4 py-3 text-gray-700 font-medium text-sm">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {topRecipients.slice(0, 10).map((recipient, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-gray-100 hover:bg-gray-50"
                  >
                    <td className="px-4 py-3 text-gray-900">
                      {recipient.name}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {recipient.paymentCount}
                    </td>
                    <td className="px-4 py-3 text-gray-900 font-medium">
                      MWK {(recipient.totalAmount / 1000000).toFixed(1)}M
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          recipient.successRate >= 95
                            ? "bg-green-100 text-green-800"
                            : recipient.successRate >= 80
                              ? "bg-yellow-100 text-yellow-800"
                              : "bg-red-100 text-red-800"
                        }`}
                      >
                        {recipient.successRate.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          recipient.status === "active"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {recipient.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
