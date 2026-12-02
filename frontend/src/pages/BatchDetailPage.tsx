import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useBatchStore } from "@/store/batch-store";
import { apiClient } from "@/services/api-client";
import { PageHeader } from "@/components/PageShell";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Play, Loader } from "lucide-react";

interface BatchItem {
  id: string;
  phoneNumber: string;
  amount: number;
  reference: string;
  status: string;
  errorMessage?: string;
}

export default function BatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBatch, getBatch, isLoading, error, clearError, uploadFile } =
    useBatchStore();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [items, setItems] = useState<BatchItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [processError, setProcessError] = useState("");
  const [showProcessConfirm, setShowProcessConfirm] = useState(false);

  // Fetch batch details
  useEffect(() => {
    if (id) {
      getBatch(id);
    }
  }, [id]);

  // Fetch batch items when batch is loaded
  useEffect(() => {
    if (currentBatch && currentBatch.totalCount > 0) {
      fetchItems();
    }
  }, [currentBatch?.id, currentBatch?.totalCount, currentBatch?.status]);

  const fetchItems = async () => {
    if (!id) return;
    setLoadingItems(true);
    try {
      let response;
      // If batch is UPLOADED or DRAFT, fetch BatchItems; otherwise fetch Payments
      if (
        currentBatch?.status === "DRAFT" ||
        currentBatch?.status === "UPLOADED"
      ) {
        response = await apiClient.getBatchItems(id);
        console.log("Batch items response:", response);
        // Map batch items to display format
        const mappedItems =
          response?.items?.map((item: any) => ({
            id: item.id,
            phoneNumber: item.phoneNumber,
            amount: item.amount,
            reference: item.reference,
            status: item.status || "PENDING",
          })) || [];
        setItems(mappedItems);
      } else {
        // For PROCESSING, COMPLETED, etc., fetch Payments
        response = await apiClient.getBatchPayments(id);
        console.log("Batch payments response:", response);
        setItems(response?.payments || []);
      }
    } catch (err) {
      console.error("Failed to fetch items:", err);
      setItems([]);
    } finally {
      setLoadingItems(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type !== "text/csv") {
        setUploadError("Please select a CSV file");
        return;
      }
      setFile(selectedFile);
      setUploadError("");
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file || !id) return;

    setUploading(true);
    try {
      await uploadFile(id, file);
      setFile(null);
      await getBatch(id);
      setUploadError("");
      // Fetch items after upload
      setTimeout(() => fetchItems(), 500);
    } catch (error) {
      setUploadError("Failed to upload file");
    } finally {
      setUploading(false);
    }
  };

  const handleProcessBatch = async () => {
    if (!id) return;

    setProcessing(true);
    setProcessError("");
    try {
      console.log("Processing batch:", id);
      await apiClient.processBatch(id);
      // Refresh batch and items after processing
      setTimeout(() => {
        getBatch(id);
        fetchItems();
      }, 1000);
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "Failed to process batch";
      setProcessError(errorMsg);
      console.error("Process batch error:", err);
    } finally {
      setProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-primary-600"></div>
          <p className="text-slate-600">Loading batch details...</p>
        </div>
      </div>
    );
  }

  if (!currentBatch) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <p className="mb-4 text-lg text-slate-600">Batch not found</p>
        <button
          onClick={() => navigate("/batches")}
          className="rounded-lg bg-primary-600 px-6 py-2 text-white transition hover:bg-primary-700"
        >
          Back to batches
        </button>
      </div>
    );
  }

  const successRate =
    currentBatch.totalCount > 0
      ? ((currentBatch.successCount / currentBatch.totalCount) * 100).toFixed(1)
      : 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title={`Batch ${currentBatch.name}`}
        description="Review status, upload payment items, and process the batch when ready."
        eyebrow="Operations"
        actions={
          <button
            onClick={() => navigate("/batches")}
            className="w-full justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
          >
            ← Back to batches
          </button>
        }
      />

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <button
              onClick={clearError}
              className="font-semibold underline hover:no-underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {uploadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">
          {uploadError}
        </div>
      )}

      {processError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">
          {processError}
        </div>
      )}

      <div className="stat-grid-responsive">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <p className="mb-1 text-sm text-slate-500">Total items</p>
          <p className="text-2xl font-semibold text-slate-900 sm:text-3xl">
            {currentBatch.totalCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <p className="mb-1 text-sm text-slate-500">Processed</p>
          <p className="text-2xl font-semibold text-green-600 sm:text-3xl">
            {currentBatch.successCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <p className="mb-1 text-sm text-slate-500">Failed</p>
          <p className="text-2xl font-semibold text-red-600 sm:text-3xl">
            {currentBatch.failureCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <p className="mb-1 text-sm text-slate-500">Success rate</p>
          <p className="text-2xl font-semibold text-blue-600 sm:text-3xl">{successRate}%</p>
        </div>
      </div>

      {(currentBatch.status === "DRAFT" ||
        currentBatch.status === "UPLOADED") && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-semibold text-slate-900">
            Upload payments
          </h2>
          <form
            onSubmit={handleFileUpload}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 focus:border-primary-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!file || uploading}
              className="w-full rounded-lg bg-primary-600 px-6 py-2.5 font-semibold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </form>
        </div>
      )}

      {(currentBatch.status === "DRAFT" ||
        currentBatch.status === "UPLOADED") &&
        currentBatch.totalCount > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <button
              onClick={() => setShowProcessConfirm(true)}
              disabled={processing}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-6 py-3 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto"
            >
              {processing ? (
                <>
                  <Loader className="h-5 w-5 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Play className="h-5 w-5" />
                  Process batch now
                </>
              )}
            </button>
          </div>
        )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-6 sm:py-4">
          <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
            Payment items ({items.length || 0})
          </h2>
        </div>

        {loadingItems ? (
          <div className="p-6 text-center">
            <Loader className="mx-auto h-6 w-6 animate-spin text-primary-600" />
            <p className="mt-2 text-slate-600">Loading items...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center text-slate-500">
            {currentBatch.totalCount === 0
              ? "No items uploaded yet"
              : "No items found for this batch"}
          </div>
        ) : (
          <>
            {/* Mobile card view for items */}
            <div className="sm:hidden">
              <div className="mobile-card-list p-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {item.phoneNumber}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          item.status === "SUCCESS"
                            ? "bg-green-100 text-green-800"
                            : item.status === "PENDING"
                              ? "bg-yellow-100 text-yellow-800"
                              : "bg-red-100 text-red-800"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">
                        {item.reference}
                      </span>
                      <span className="font-semibold text-slate-900">
                        MWK {item.amount.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Desktop table view */}
            <div className="table-responsive hidden sm:block">
              <table className="min-w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 sm:px-6">
                      Phone number
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 sm:px-6">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 sm:px-6">
                      Reference
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-700 sm:px-6">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item.id} className="transition hover:bg-slate-50/70">
                      <td className="px-4 py-4 text-slate-900 sm:px-6">
                        {item.phoneNumber}
                      </td>
                      <td className="px-4 py-4 text-slate-900 sm:px-6">
                        MWK {item.amount.toLocaleString()}
                      </td>
                      <td className="px-4 py-4 text-slate-600 sm:px-6">
                        {item.reference}
                      </td>
                      <td className="px-4 py-4 text-sm sm:px-6">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            item.status === "SUCCESS"
                              ? "bg-green-100 text-green-800"
                              : item.status === "PENDING"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-red-100 text-red-800"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">
          Batch details
        </h3>
        <div className="detail-grid sm:grid sm:grid-cols-3 sm:gap-4">
          <div>
            <p className="text-sm text-slate-500">Status</p>
            <p className="text-sm font-semibold text-slate-900">
              {currentBatch.status}
            </p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Created</p>
            <p className="text-sm font-semibold text-slate-900">
              {new Date(currentBatch.createdAt).toLocaleDateString()}
            </p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Updated</p>
            <p className="text-sm font-semibold text-slate-900">
              {new Date(currentBatch.updatedAt).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showProcessConfirm}
        title="Process Batch Payments"
        message={`Are you sure you want to process this batch? This will send payments to ${currentBatch.totalCount} recipient${currentBatch.totalCount !== 1 ? "s" : ""} and cannot be undone.`}
        confirmLabel={processing ? "Processing..." : "Yes, Process Payments"}
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleProcessBatch}
        onCancel={() => setShowProcessConfirm(false)}
        loading={processing}
      />
    </div>
  );
}
