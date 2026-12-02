import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  SearchX,
} from "lucide-react";
import { apiClient } from "@/services/api-client";
import { exportToCSV, exportToJSON } from "@/utils/export";
import { useNotificationStore } from "@/store/notification-store";
import { PageHeader, EmptyState } from "@/components/PageShell";

interface ReportFile {
  id: string;
  batchId: string;
  type: "EXCEL" | "PDF";
  filePath: string;
  generatedAt: string;
  fileSize?: number;
}

interface ReportData {
  id: string;
  batchId: string;
  totalItems: number;
  successCount: number;
  failureCount: number;
  successRate: number;
  totalAmount: number;
  excelPath?: string;
  pdfPath?: string;
  createdAt: string;
  updatedAt: string;
}

export default function ReportsPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();
  const { addToast } = useNotificationStore();

  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [reports, setReports] = useState<ReportFile[]>([]);
  const [allReports, setAllReports] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState<"EXCEL" | "PDF" | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<string>("all");

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      if (batchId) {
        // Load report for specific batch
        console.log("[ReportsPage] Loading reports for batchId:", batchId);
        const data = await apiClient.getReport(batchId);
        console.log("[ReportsPage] Reports loaded successfully:", data);
        const reportObj = data.report || null;

        setReportData(reportObj);

        // Transform single report into array of report files for display
        if (reportObj) {
          const reportFiles: ReportFile[] = [];

          if (reportObj.excelPath) {
            reportFiles.push({
              id: `${reportObj.id}-excel`,
              batchId: reportObj.batchId,
              type: "EXCEL",
              filePath: reportObj.excelPath,
              generatedAt: reportObj.updatedAt,
              fileSize: 0,
            });
          }

          if (reportObj.pdfPath) {
            reportFiles.push({
              id: `${reportObj.id}-pdf`,
              batchId: reportObj.batchId,
              type: "PDF",
              filePath: reportObj.pdfPath,
              generatedAt: reportObj.updatedAt,
              fileSize: 0,
            });
          }

          setReports(reportFiles);
        } else {
          setReports([]);
        }
      } else {
        // Load all batches to display
        console.log("[ReportsPage] Loading all batches for reports overview");
        const batchesResponse = await apiClient.listBatches();
        const allBatches = batchesResponse.batches || [];
        setBatches(allBatches);

        // Transform batches into report items (don't fetch actual reports as they may not exist)
        const reportItems = allBatches.map((batch: any) => ({
          id: batch.id,
          batchId: batch.id,
          batchName: batch.name,
          totalItems: batch.totalItems || 0,
          successCount: batch.successCount || 0,
          failureCount: batch.failureCount || 0,
          successRate:
            batch.totalItems > 0
              ? (batch.successCount || 0) / batch.totalItems
              : 0,
          totalAmount: batch.totalAmount || 0,
          createdAt: batch.createdAt,
          updatedAt: batch.updatedAt,
        }));
        setAllReports(reportItems);
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message || "Failed to load reports";
      console.error("[ReportsPage] Error loading reports:", {
        message: errorMessage,
        status: err.response?.status,
        error: err,
        batchId,
      });
      setError(errorMessage);
      setReportData(null);
      setReports([]);
      setAllReports([]);
    } finally {
      setIsLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    loadReports();
  }, [batchId, loadReports]);

  const handleGenerateReport = async (type: "EXCEL" | "PDF") => {
    if (!batchId) return;

    setGenerating(type);
    setError("");
    try {
      console.log(
        `[ReportsPage] Generating ${type} report for batchId:`,
        batchId,
      );
      if (type === "EXCEL") {
        await apiClient.generateExcelReport(batchId);
      } else {
        await apiClient.generatePdfReport(batchId);
      }
      console.log(`[ReportsPage] ${type} report generated successfully`);
      await loadReports();
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message || `Failed to generate ${type} report`;
      console.error(`[ReportsPage] Error generating ${type} report:`, {
        message: errorMessage,
        status: err.response?.status,
        error: err,
        batchId,
        type,
      });
      setError(errorMessage);
    } finally {
      setGenerating(null);
    }
  };

  const handleDownload = async (report: ReportFile) => {
    try {
      const blob = await apiClient.downloadReport(
        report.batchId,
        report.type.toLowerCase() as any,
      );

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `report-${new Date().getTime()}.${report.type === "EXCEL" ? "xlsx" : "pdf"}`,
      );
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to download report");
    }
  };

  const handleExportCSV = () => {
    try {
      if (reportData) {
        // Export single batch report
        const data = [
          {
            metric: "Total Items",
            value: reportData.totalItems,
          },
          {
            metric: "Successful",
            value: reportData.successCount,
          },
          {
            metric: "Failed",
            value: reportData.failureCount,
          },
          {
            metric: "Success Rate",
            value: `${(reportData.successRate * 100).toFixed(1)}%`,
          },
          {
            metric: "Total Amount (MWK)",
            value: reportData.totalAmount.toFixed(2),
          },
        ];
        exportToCSV(data, ["metric", "value"], {
          filename: `batch-report-${batchId}`,
        });
        addToast("Report exported to CSV", "success");
      } else if (allReports.length > 0) {
        // Export all reports
        const data = allReports.map((report) => ({
          batchName: report.batchName,
          totalItems: report.totalItems,
          successful: report.successCount,
          failed: report.failureCount,
          successRate: `${(report.successRate * 100).toFixed(1)}%`,
          totalAmount: report.totalAmount.toFixed(2),
          createdAt: new Date(report.createdAt).toLocaleDateString(),
        }));
        exportToCSV(
          data,
          [
            "batchName",
            "totalItems",
            "successful",
            "failed",
            "successRate",
            "totalAmount",
            "createdAt",
          ],
          { filename: "all-batch-reports" },
        );
        addToast("All reports exported to CSV", "success");
      }
    } catch (err) {
      addToast("Failed to export CSV", "error");
    }
  };

  const handleExportJSON = () => {
    try {
      if (reportData) {
        // Export single batch report as JSON
        const data = {
          batchId: reportData.batchId,
          totalItems: reportData.totalItems,
          successCount: reportData.successCount,
          failureCount: reportData.failureCount,
          successRate: `${(reportData.successRate * 100).toFixed(1)}%`,
          totalAmount: reportData.totalAmount,
          createdAt: reportData.createdAt,
          updatedAt: reportData.updatedAt,
        };
        exportToJSON([data], { filename: `batch-report-${batchId}` });
        addToast("Report exported to JSON", "success");
      } else if (allReports.length > 0) {
        // Export all reports as JSON
        const data = {
          exportDate: new Date().toISOString(),
          totalBatches: allReports.length,
          batches: allReports.map((report) => ({
            batchName: report.batchName,
            totalItems: report.totalItems,
            successful: report.successCount,
            failed: report.failureCount,
            successRate: `${(report.successRate * 100).toFixed(1)}%`,
            totalAmount: report.totalAmount,
            createdAt: report.createdAt,
          })),
        };
        exportToJSON([data], { filename: "all-batch-reports" });
        addToast("All reports exported to JSON", "success");
      }
    } catch (err) {
      addToast("Failed to export JSON", "error");
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return "N/A";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Generate and export operational reports for records and review."
        eyebrow="Operations"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(reportData || allReports.length > 0) && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:from-blue-700 hover:to-blue-800"
                  title="Export as CSV"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  CSV
                </button>
                <button
                  onClick={handleExportJSON}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-purple-700 px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:from-purple-700 hover:to-purple-800"
                  title="Export as JSON"
                >
                  <FileJson className="h-4 w-4" />
                  JSON
                </button>
              </div>
            )}
            {batchId && (
              <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <button
                  onClick={() => handleGenerateReport("EXCEL")}
                  disabled={generating === "EXCEL"}
                  className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-green-600 to-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-green-700 hover:to-green-800 disabled:cursor-not-allowed disabled:from-slate-400 disabled:to-slate-500"
                >
                  {generating === "EXCEL" ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-white"></div>
                      Generating...
                    </>
                  ) : (
                    <>📊 Generate Excel</>
                  )}
                </button>
                <button
                  onClick={() => handleGenerateReport("PDF")}
                  disabled={generating === "PDF"}
                  className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-blue-700 hover:to-blue-800 disabled:cursor-not-allowed disabled:from-slate-400 disabled:to-slate-500"
                >
                  {generating === "PDF" ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-white"></div>
                      Generating...
                    </>
                  ) : (
                    <>📄 Generate PDF</>
                  )}
                </button>
              </div>
            )}
          </div>
        }
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {!batchId && isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        ) : !batchId && !isLoading ? (
          allReports.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No reports yet"
              description="Create a batch and generate your first report to get started."
              action={
                <button
                  onClick={() => {
                    window.location.href = "/batches";
                  }}
                  className="rounded-xl bg-primary-600 px-4 py-2 font-semibold text-white transition hover:bg-primary-700"
                >
                  Go to Batches
                </button>
              }
            />
          ) : (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-gray-900">
                All Batch Reports
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {allReports.map((report) => (
                  <div
                    key={report.id}
                    className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition"
                  >
                    <div className="p-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {report.batchName}
                      </h3>
                      <div className="space-y-2 text-sm text-gray-600 mb-4">
                        <div className="flex justify-between">
                          <span>Success Rate:</span>
                          <span className="font-medium text-gray-900">
                            {(report.successRate * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Total Amount:</span>
                          <span className="font-medium text-gray-900">
                            {Number(report.totalAmount).toFixed(2)} MWK
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Successful:</span>
                          <span className="font-medium text-green-600">
                            {report.successCount}/{report.totalItems}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => navigate(`/batches/${report.batchId}`)}
                          className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2 rounded text-xs font-medium transition"
                        >
                          View Batch
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : (
          <>
            {error && (
              <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
                {error}
              </div>
            )}

            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
              </div>
            ) : reports.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="No reports generated yet"
                description="Generate your first report using the buttons above."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  {reports.map((report) => (
                    <div
                      key={report.id}
                      className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition"
                    >
                      <div className="p-6">
                        <div className="flex items-start justify-between mb-4">
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900">
                              {report.type === "EXCEL" ? "📊" : "📄"}{" "}
                              {report.type} Report
                            </h3>
                            <p className="text-sm text-gray-600 mt-1">
                              Generated {formatDate(report.generatedAt)}
                            </p>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-medium ${
                              report.type === "EXCEL"
                                ? "bg-green-100 text-green-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {report.type}
                          </span>
                        </div>

                        <div className="bg-gray-50 p-4 rounded-lg mb-4 space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600">
                              File Size
                            </span>
                            <span className="text-sm font-medium text-gray-900">
                              {formatFileSize(report.fileSize)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600">
                              Report ID
                            </span>
                            <span className="text-xs font-mono text-gray-900">
                              {report.id.substring(0, 8)}...
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDownload(report)}
                          className="w-full bg-primary-600 hover:bg-primary-700 text-white py-2 rounded-lg font-medium transition flex items-center justify-center gap-2"
                        >
                          ⬇️ Download {report.type}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-white rounded-lg shadow-md p-6">
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">
                    Report History
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100 border-b">
                        <tr>
                          <th className="px-6 py-3 text-left font-semibold text-gray-700">
                            Type
                          </th>
                          <th className="px-6 py-3 text-left font-semibold text-gray-700">
                            Generated
                          </th>
                          <th className="px-6 py-3 text-left font-semibold text-gray-700">
                            Size
                          </th>
                          <th className="px-6 py-3 text-left font-semibold text-gray-700">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map((report) => (
                          <tr
                            key={report.id}
                            className="border-b hover:bg-gray-50 transition"
                          >
                            <td className="px-6 py-4">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-medium ${
                                  report.type === "EXCEL"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-blue-100 text-blue-800"
                                }`}
                              >
                                {report.type}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-gray-700 text-xs">
                              {formatDate(report.generatedAt)}
                            </td>
                            <td className="px-6 py-4 text-gray-700">
                              {formatFileSize(report.fileSize)}
                            </td>
                            <td className="px-6 py-4">
                              <button
                                onClick={() => handleDownload(report)}
                                className="text-primary-600 hover:text-primary-700 font-medium transition"
                              >
                                Download
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
