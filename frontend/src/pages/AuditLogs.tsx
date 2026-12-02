import { useEffect, useState } from "react";
import { apiClient } from "@/services/api-client";

interface AuditLog {
  id: string;
  action: string;
  userId: string;
  userName: string;
  resourceId: string;
  resourceType: string;
  changes: any;
  ipAddress: string;
  userAgent: string;
  timestamp: string;
}

type FilterType =
  | "all"
  | "user"
  | "resource"
  | "action"
  | "sensitive"
  | "date-range";

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [filterValue, setFilterValue] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(0);
  const LIMIT = 20;

  useEffect(() => {
    loadLogs();
  }, [filterType, currentPage]);

  const loadLogs = async () => {
    try {
      setLoading(true);
      setError(null);

      let result;

      switch (filterType) {
        case "user":
          if (!filterValue) {
            setError("Please enter a user ID");
            setLoading(false);
            return;
          }
          result = await apiClient.getUserAuditLogs(filterValue);
          break;
        case "resource":
          if (!filterValue) {
            setError("Please enter a resource ID");
            setLoading(false);
            return;
          }
          result = await apiClient.getResourceAuditLogs(filterValue);
          break;
        case "action":
          if (!filterValue) {
            setError("Please select an action");
            setLoading(false);
            return;
          }
          result = await apiClient.getActionAuditLogs(filterValue);
          break;
        case "sensitive":
          result = await apiClient.getSensitiveAuditLogs();
          break;
        case "date-range":
          if (!startDate || !endDate) {
            setError("Please provide both start and end dates");
            setLoading(false);
            return;
          }
          result = await apiClient.getAuditLogsByDateRange(startDate, endDate);
          break;
        default:
          result = await apiClient.getAuditLogs(LIMIT, currentPage * LIMIT);
      }

      setLogs(Array.isArray(result) ? result : result?.logs || []);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load audit logs");
      console.error("Audit logs error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFilter = async () => {
    setCurrentPage(0);
    await loadLogs();
  };

  const handleReset = () => {
    setFilterType("all");
    setFilterValue("");
    setStartDate("");
    setEndDate("");
    setCurrentPage(0);
  };

  const getActionColor = (action: string) => {
    const colors: Record<string, string> = {
      BATCH_CREATED: "bg-blue-100 text-blue-800",
      BATCH_UPDATED: "bg-amber-100 text-amber-800",
      PAYMENT_CONFIRMED: "bg-green-100 text-green-800",
      PAYMENT_FAILED: "bg-red-100 text-red-800",
      USER_ROLE_CHANGED: "bg-purple-100 text-purple-800",
      PASSWORD_CHANGED: "bg-pink-100 text-pink-800",
      RECONCILIATION_COMPLETED: "bg-teal-100 text-teal-800",
      REPORT_GENERATED: "bg-cyan-100 text-cyan-800",
    };
    return colors[action] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="space-y-6">
      {/* Filter Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-bold mb-4">Filter Audit Logs</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filter Type
            </label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as FilterType)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
            >
              <option value="all">All Logs</option>
              <option value="user">By User ID</option>
              <option value="resource">By Resource ID</option>
              <option value="action">By Action</option>
              <option value="sensitive">Sensitive Operations Only</option>
              <option value="date-range">By Date Range</option>
            </select>
          </div>

          {(filterType === "user" || filterType === "resource") && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {filterType === "user" ? "User ID" : "Resource ID"}
              </label>
              <input
                type="text"
                value={filterValue}
                onChange={(e) => setFilterValue(e.target.value)}
                placeholder={
                  filterType === "user" ? "e.g., user-123" : "e.g., batch-456"
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
              />
            </div>
          )}

          {filterType === "action" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Action Type
              </label>
              <select
                value={filterValue}
                onChange={(e) => setFilterValue(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
              >
                <option value="">Select an action</option>
                <option value="BATCH_CREATED">Batch Created</option>
                <option value="BATCH_UPDATED">Batch Updated</option>
                <option value="PAYMENT_CONFIRMED">Payment Confirmed</option>
                <option value="PAYMENT_FAILED">Payment Failed</option>
                <option value="USER_ROLE_CHANGED">User Role Changed</option>
                <option value="PASSWORD_CHANGED">Password Changed</option>
                <option value="RECONCILIATION_COMPLETED">
                  Reconciliation Completed
                </option>
                <option value="REPORT_GENERATED">Report Generated</option>
              </select>
            </div>
          )}

          {filterType === "date-range" && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Start Date
                </label>
                <input
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  End Date
                </label>
                <input
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex gap-3 mt-4">
          <button
            onClick={handleFilter}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded transition"
          >
            Apply Filter
          </button>
          <button
            onClick={handleReset}
            className="bg-gray-400 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded transition"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          <p className="font-bold">Error</p>
          <p>{error}</p>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      )}

      {/* Logs Table */}
      {!loading && logs.length > 0 && (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-900">
                    Action
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-900">
                    User
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-900">
                    Resource
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-900">
                    IP Address
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-900">
                    Timestamp
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="border-t border-gray-200 hover:bg-gray-50"
                  >
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-1 rounded text-xs font-medium ${getActionColor(
                          log.action,
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-gray-900">
                          {log.userName || "Unknown"}
                        </p>
                        <p className="text-xs text-gray-500">{log.userId}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-gray-900">
                          {log.resourceType || "N/A"}
                        </p>
                        <p className="text-xs text-gray-500">
                          {log.resourceId || "-"}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{log.ipAddress}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filterType === "all" && (
            <div className="flex items-center justify-between bg-gray-50 px-4 py-3 border-t border-gray-200">
              <div className="text-sm text-gray-600">
                Showing {currentPage * LIMIT + 1} to{" "}
                {Math.min((currentPage + 1) * LIMIT, logs.length)} of{" "}
                {logs.length}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                  disabled={currentPage === 0}
                  className="bg-gray-300 hover:bg-gray-400 disabled:bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded transition"
                >
                  Previous
                </button>
                <button
                  onClick={() => setCurrentPage(currentPage + 1)}
                  disabled={logs.length < (currentPage + 1) * LIMIT}
                  className="bg-gray-300 hover:bg-gray-400 disabled:bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded transition"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* No Results */}
      {!loading && logs.length === 0 && (
        <div className="bg-gray-50 rounded-lg border border-gray-200 px-4 py-8 text-center">
          <p className="text-gray-600">
            No audit logs found for the selected filter
          </p>
        </div>
      )}
    </div>
  );
}
