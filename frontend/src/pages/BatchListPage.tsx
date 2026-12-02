import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2, Eye, SearchX } from "lucide-react";
import { useBatchStore } from "@/store/batch-store";
import DataTable from "@/components/DataTable";
import Pagination from "@/components/Pagination";
import SearchFilter from "@/components/SearchFilter";
import { PageHeader, EmptyState } from "@/components/PageShell";
import { useNotificationStore } from "@/store/notification-store";
import { apiClient } from "@/services/api-client";

type SortDirection = "asc" | "desc";
type SortColumn = "name" | "status" | "createdAt" | "totalCount" | undefined;

export default function BatchListPage() {
  const navigate = useNavigate();
  const { batches, listBatches, isLoading, error, clearError, page, pages } =
    useBatchStore();
  const { addToast } = useNotificationStore();
  const [status, setStatus] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortColumn, setSortColumn] = useState<SortColumn>("createdAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  useEffect(() => {
    listBatches(status || undefined, page);
  }, [status, page, listBatches]);

  const handleStatusFilter = (newStatus: string) => {
    setStatus(newStatus);
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column as SortColumn);
      setSortDirection("asc");
    }
  };

  const filteredBatches = batches.filter((batch) =>
    batch.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      DRAFT:
        "bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border border-gray-200",
      UPLOADED:
        "bg-gradient-to-r from-blue-100 to-blue-50 text-blue-700 border border-blue-200",
      PROCESSING:
        "bg-gradient-to-r from-amber-100 to-amber-50 text-amber-700 border border-amber-200",
      COMPLETED:
        "bg-gradient-to-r from-green-100 to-green-50 text-green-700 border border-green-200",
      FAILED:
        "bg-gradient-to-r from-red-100 to-red-50 text-red-700 border border-red-200",
      CANCELLED:
        "bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border border-gray-200",
    };
    return (
      colors[status] ||
      "bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border border-gray-200"
    );
  };

  const handleDelete = async (batchId: string) => {
    if (window.confirm("Are you sure you want to delete this batch?")) {
      try {
        await apiClient.post(`/batches/${batchId}/cancel`);
        addToast("Batch cancelled successfully", "success");
        listBatches(status || undefined, page);
      } catch (err) {
        addToast("Failed to cancel batch", "error");
      }
    }
  };

  const columns = [
    {
      key: "name",
      label: "Batch Name",
      sortable: true,
      render: (batch: any) => (
        <button
          onClick={() => navigate(`/batches/${batch.id}`)}
          className="text-primary-600 hover:text-primary-700 font-medium transition"
        >
          {batch.name}
        </button>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (batch: any) => (
        <span
          className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(batch.status)}`}
        >
          {batch.status}
        </span>
      ),
    },
    {
      key: "totalCount",
      label: "Items",
      sortable: true,
      render: (batch: any) => (
        <span className="text-gray-700">{batch.totalCount}</span>
      ),
    },
    {
      key: "successCount",
      label: "Success / Failed",
      sortable: false,
      render: (batch: any) => (
        <div className="text-gray-700">
          <span className="text-green-600 font-medium">
            {batch.successCount}
          </span>
          {" / "}
          <span className="text-red-600 font-medium">{batch.failureCount}</span>
        </div>
      ),
    },
    {
      key: "createdAt",
      label: "Created",
      sortable: true,
      render: (batch: any) => (
        <span className="text-gray-700">
          {new Date(batch.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      sortable: false,
      render: (batch: any) => (
        <div className="flex gap-2">
          <button
            onClick={() => navigate(`/batches/${batch.id}`)}
            className="p-2 hover:bg-blue-100 rounded-lg text-blue-600 transition"
            title="View batch details"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(batch.id)}
            className="p-2 hover:bg-red-100 rounded-lg text-red-600 transition"
            title="Cancel batch"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Batches"
        description="Create, review, and manage payment batches from one place."
        eyebrow="Operations"
        actions={
          <button
            onClick={() => navigate("/batches/create")}
            className="flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-primary-700 page-header-actions"
          >
            <Plus className="h-4 w-4" />
            Create Batch
          </button>
        }
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-3 text-lg font-semibold text-gray-900 sm:mb-4">
          Filter by Status
        </h2>
        <div className="flex gap-2 filter-buttons">
          <button
            onClick={() => handleStatusFilter("")}
            className={`shrink-0 rounded-lg px-3 py-2 font-medium transition sm:px-4 ${
              status === ""
                ? "bg-gradient-to-r from-primary-600 to-primary-700 text-white shadow-md"
                : "border border-gray-200 bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            All
          </button>
          {["DRAFT", "UPLOADED", "PROCESSING", "COMPLETED", "FAILED"].map(
            (s) => (
              <button
                key={s}
                onClick={() => handleStatusFilter(s)}
                className={`shrink-0 rounded-lg px-3 py-2 font-medium transition sm:px-4 ${
                  status === s
                    ? "bg-gradient-to-r from-primary-600 to-primary-700 text-white shadow-md"
                    : "border border-gray-200 bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {s}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="mb-4 sm:mb-6">
        <SearchFilter
          value={searchTerm}
          onChange={(value) => setSearchTerm(value)}
          placeholder="Search batch names..."
          onClear={() => setSearchTerm("")}
        />
      </div>

      {error && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-3 text-red-700 shadow-sm sm:mb-6 sm:p-4">
          <span className="text-sm font-medium">{error}</span>
          <button
            onClick={clearError}
            className="font-bold text-red-600 hover:text-red-800"
          >
            ✕
          </button>
        </div>
      )}

      {filteredBatches.length === 0 && !isLoading ? (
        <EmptyState
          icon={SearchX}
          title="No batches match your filters"
          description="Try a different search term or create a new batch to get started."
          action={
            <button
              onClick={() => navigate("/batches/create")}
              className="rounded-xl bg-primary-600 px-4 py-2 font-semibold text-white transition hover:bg-primary-700"
            >
              Create a batch
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Mobile card view */}
          <div className="sm:hidden">
            {isLoading ? (
              <div className="p-6 text-center">
                <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary-600 border-t-transparent"></div>
                <p className="mt-2 text-slate-600">Loading batches...</p>
              </div>
            ) : filteredBatches.length === 0 ? (
              <div className="p-6 text-center text-slate-500">
                No batches found
              </div>
            ) : (
              <div className="mobile-card-list p-3">
                {filteredBatches.map((batch) => (
                  <div
                    key={batch.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <button
                        onClick={() => navigate(`/batches/${batch.id}`)}
                        className="text-left font-semibold text-primary-600 transition hover:text-primary-700"
                      >
                        {batch.name}
                      </button>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusColor(batch.status)}`}
                      >
                        {batch.status}
                      </span>
                    </div>
                    <div className="mb-3 grid grid-cols-2 gap-2 text-sm text-slate-600">
                      <div>
                        <span className="text-slate-400">Items: </span>
                        {batch.totalCount}
                      </div>
                      <div>
                        <span className="text-green-600 font-medium">{batch.successCount}</span>
                        {" / "}
                        <span className="text-red-600 font-medium">{batch.failureCount}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400">Created: </span>
                        {new Date(batch.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => navigate(`/batches/${batch.id}`)}
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-blue-600 transition hover:bg-blue-50"
                      >
                        <Eye className="h-4 w-4" />
                        View
                      </button>
                      <button
                        onClick={() => handleDelete(batch.id)}
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Desktop table view */}
          <div className="hidden sm:block">
            <DataTable
              columns={columns}
              data={filteredBatches}
              isLoading={isLoading}
              sortColumn={sortColumn}
              sortDirection={sortDirection}
              onSort={handleSort}
              emptyMessage="No batches found. Create your first batch to get started!"
            />
          </div>
        </div>
      )}

      {pages > 1 && !isLoading && (
        <div className="mt-4 sm:mt-6">
          <Pagination
            currentPage={page}
            totalPages={pages}
            onPageChange={(newPage) =>
              listBatches(status || undefined, newPage)
            }
          />
        </div>
      )}
    </div>
  );
}
