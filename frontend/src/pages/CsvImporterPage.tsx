import { useState, useRef } from "react";
import {
  Upload,
  AlertCircle,
  CheckCircle,
  XCircle,
  FileText,
  Download,
  RefreshCw,
  Zap,
  AlertTriangle,
  ArrowRight,
  Shield,
  BarChart3,
} from "lucide-react";
import { apiClient } from "@/services/api-client";
import { useNotificationStore } from "@/store/notification-store";

interface ValidationError {
  lineNumber: number;
  field: string;
  value: string;
  issue: string;
  suggestion?: string;
  severity: "error" | "warning";
  fixable: boolean;
}

interface ValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors: ValidationError[];
  warnings: string[];
  statistics: {
    totalAmount: number;
    recipientCount: number;
    batchSize: number;
    estimatedDuration: string;
  };
}

export default function CsvImporter() {
  const { addToast } = useNotificationStore();
  const [csvContent, setCsvContent] = useState<string>("");
  const [validationResult, setValidationResult] =
    useState<ValidationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "review">("upload");
  const [fileName, setFileName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      handleFile(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0]) {
      handleFile(files[0]);
    }
  };

  const handleFile = async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      const msg = "Please upload a CSV file";
      setError(msg);
      addToast(msg, "error");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      const msg = "File size must be less than 10MB";
      setError(msg);
      addToast(msg, "error");
      return;
    }

    setFileName(file.name);
    setError(null);
    const content = await file.text();
    setCsvContent(content);
    addToast(`File ${file.name} loaded successfully`, "success");
    await validateCsv(content);
    setStep("preview");
  };

  const validateCsv = async (content: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await apiClient.post("/csv/validate", {
        csvContent: content,
      });

      const data = response.data;
      setValidationResult(data.data || data);

      // Show validation summary
      const result = data.data || data;
      if (result.valid) {
        addToast(
          `Validation successful: ${result.validRows} of ${result.totalRows} rows are valid`,
          "success",
        );
      } else if (result.errorRows > 0) {
        addToast(
          `Validation found ${result.errorRows} errors and ${result.warnings?.length || 0} warnings`,
          "warning",
        );
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || (err as Error).message;
      setError(msg);
      addToast(`Validation failed: ${msg}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const applyAutoFixes = async () => {
    try {
      setLoading(true);
      setError(null);
      addToast("Applying auto-fixes to CSV data...", "info");

      const response = await apiClient.post("/csv/validate-with-fixes", {
        csvContent,
      });

      const data = response.data;
      setValidationResult(data.data || data);

      if (data.data?.fixedContent) {
        setCsvContent(data.data.fixedContent);
        addToast("Auto-fixes applied successfully", "success");
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || (err as Error).message;
      setError(msg);
      addToast(`Failed to apply fixes: ${msg}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const downloadErrors = () => {
    if (!validationResult) return;

    const csv = [
      "Line,Field,Value,Issue,Suggestion",
      ...validationResult.errors.map(
        (e) =>
          `${e.lineNumber},"${e.field}","${e.value}","${e.issue}","${e.suggestion || ""}"`,
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `validation-errors-${Date.now()}.csv`;
    a.click();
  };

  const handleImport = async () => {
    try {
      setLoading(true);
      setError(null);

      // Step 1: Create a new batch using the API client method
      addToast("Creating batch...", "info");
      const batchData = await apiClient.createBatch(
        `Batch ${new Date().toLocaleString()}`,
        `CSV Import: ${fileName}`,
      );

      const batchId = batchData?.batch?.id;

      if (!batchId) {
        console.error("Batch response:", batchData);
        throw new Error("Failed to create batch - no ID in response");
      }

      addToast("Batch created successfully", "success");

      // Step 2: Upload the CSV file to the batch
      addToast("Uploading CSV file...", "info");
      const csvBlob = new Blob([csvContent], { type: "text/csv" });
      const file = new File([csvBlob], fileName, { type: "text/csv" });

      await apiClient.uploadBatchFile(batchId, file);
      addToast("CSV file uploaded successfully", "success");

      // Step 3: Redirect to batch details page
      addToast("Redirecting to batch details...", "success", 2000);
      setTimeout(() => {
        window.location.href = `/batches/${batchId}`;
      }, 1500);
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.message ||
        (err instanceof Error ? err.message : "Failed to import CSV");
      setError(errorMsg);
      addToast(`Import failed: ${errorMsg}`, "error");
      console.error("Import error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      {/* Header with Gradient Background */}
      <div className="bg-gradient-to-r from-primary-600 via-primary-500 to-primary-600 border-b border-primary-200 shadow-lg">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-white/20 rounded-lg backdrop-blur">
                  <Upload className="w-6 h-6 text-white" />
                </div>
                <h1 className="text-4xl font-bold text-white">Import CSV</h1>
              </div>
              <p className="text-primary-100 text-lg">
                Upload and validate your payment data securely
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-primary-100 text-sm bg-white/10 px-4 py-2 rounded-lg backdrop-blur">
              <Shield className="w-4 h-4" />
              Validated & Secure
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Enhanced Progress Steps */}
        <div className="mb-12">
          <div className="flex items-center justify-between">
            {["Upload", "Preview", "Review"].map((label, idx) => {
              const steps: Array<"upload" | "preview" | "review"> = [
                "upload",
                "preview",
                "review",
              ];
              const isActive = steps.indexOf(step) >= idx;
              const isCurrent = steps.indexOf(step) === idx;
              const stepIcons = [Upload, BarChart3, CheckCircle];
              const StepIcon = stepIcons[idx];

              return (
                <div key={label} className="flex-1 flex items-center">
                  <div className="flex flex-col items-center flex-1">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center font-semibold transition-all mb-2 shadow-lg ${
                        isCurrent
                          ? "bg-primary-600 text-white scale-110 shadow-primary-600/50"
                          : isActive
                            ? "bg-primary-100 text-primary-600"
                            : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      <StepIcon className="w-5 h-5" />
                    </div>
                    <span
                      className={`text-sm font-semibold transition-colors ${
                        isActive ? "text-primary-600" : "text-gray-600"
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                  {idx < 2 && (
                    <div className="hidden sm:block flex-1 h-1 mx-2 mb-6">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isActive ? "bg-primary-600" : "bg-gray-200"
                        }`}
                      ></div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900">Error</h3>
              <p className="text-red-700 text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Upload Step */}
        {step === "upload" && (
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-300 ${
              dragActive
                ? "border-primary-500 bg-primary-50 shadow-lg shadow-primary-200"
                : "border-gray-300 bg-white hover:border-primary-400 hover:bg-primary-50/50"
            }`}
          >
            <div className="flex justify-center mb-6">
              <div
                className={`p-4 rounded-2xl transition-all ${
                  dragActive ? "bg-primary-100 scale-110" : "bg-gray-100"
                }`}
              >
                <Upload
                  className={`w-12 h-12 transition-colors ${
                    dragActive ? "text-primary-600" : "text-gray-400"
                  }`}
                />
              </div>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {dragActive ? "Drop your file here" : "Drop your CSV file here"}
            </h3>
            <p className="text-gray-600 mb-8 max-w-md mx-auto">
              {dragActive
                ? "Release to upload your payment data"
                : "or click to browse your computer for a CSV file"}
            </p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-8 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-all font-semibold shadow-md hover:shadow-lg inline-flex items-center gap-2"
            >
              <Upload className="w-5 h-5" />
              Select File
            </button>
            <div className="mt-8 pt-8 border-t border-gray-200 flex items-center justify-center gap-4 text-xs text-gray-500 flex-wrap">
              <span className="flex items-center gap-1">
                <CheckCircle className="w-4 h-4 text-green-600" />
                CSV format
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <CheckCircle className="w-4 h-4 text-green-600" />
                Max 10MB
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Shield className="w-4 h-4 text-blue-600" />
                Secure upload
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        )}

        {/* Preview Step */}
        {step === "preview" && validationResult && (
          <div className="space-y-6">
            {/* File Info Card */}
            <div className="bg-gradient-to-br from-blue-50 to-blue-50/50 rounded-2xl p-6 border border-blue-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <FileText className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900 text-lg">
                    {fileName}
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {validationResult.totalRows.toLocaleString()} rows • CSV
                    format
                  </p>
                </div>
                <button
                  onClick={() => setStep("upload")}
                  className="text-primary-600 hover:text-primary-700 font-semibold text-sm px-4 py-2 rounded-lg hover:bg-primary-50 transition-colors"
                >
                  Change
                </button>
              </div>
            </div>

            {/* Validation Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <FileText className="w-4 h-4 text-blue-600" />
                  </div>
                  <p className="text-gray-600 text-xs font-semibold">Rows</p>
                </div>
                <p className="text-3xl font-bold text-gray-900">
                  {validationResult.totalRows}
                </p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-gray-600 text-xs font-semibold">Valid</p>
                </div>
                <p className="text-3xl font-bold text-green-600">
                  {validationResult.validRows}
                </p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <XCircle className="w-4 h-4 text-red-600" />
                  </div>
                  <p className="text-gray-600 text-xs font-semibold">Errors</p>
                </div>
                <p className="text-3xl font-bold text-red-600">
                  {validationResult.errorRows}
                </p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Zap className="w-4 h-4 text-purple-600" />
                  </div>
                  <p className="text-gray-600 text-xs font-semibold">Time</p>
                </div>
                <p className="text-2xl font-bold text-purple-600">
                  {validationResult.statistics.estimatedDuration}
                </p>
              </div>
            </div>

            {/* Processing Statistics */}
            <div className="bg-gradient-to-br from-indigo-50 to-indigo-50/50 border border-indigo-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-5 h-5 text-indigo-600" />
                <h4 className="font-semibold text-indigo-900">
                  Processing Details
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-indigo-600 text-xs font-semibold uppercase tracking-wide">
                    Recipients
                  </p>
                  <p className="text-2xl font-bold text-indigo-900 mt-2">
                    {validationResult.statistics.recipientCount}
                  </p>
                </div>
                <div>
                  <p className="text-indigo-600 text-xs font-semibold uppercase tracking-wide">
                    Total Amount
                  </p>
                  <p className="text-2xl font-bold text-indigo-900 mt-2">
                    MWK{" "}
                    {(
                      validationResult.statistics.totalAmount / 1000000
                    ).toFixed(1)}
                    M
                  </p>
                </div>
                <div>
                  <p className="text-indigo-600 text-xs font-semibold uppercase tracking-wide">
                    Success Rate
                  </p>
                  <p className="text-2xl font-bold text-indigo-900 mt-2">
                    {validationResult.valid
                      ? "100%"
                      : `${((validationResult.validRows / validationResult.totalRows) * 100).toFixed(0)}%`}
                  </p>
                </div>
              </div>
            </div>

            {/* Errors Section */}
            {validationResult.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-semibold text-red-900 flex items-center gap-2 text-lg">
                    <div className="p-2 bg-red-100 rounded-lg">
                      <AlertCircle className="w-5 h-5 text-red-600" />
                    </div>
                    {validationResult.errors.length} Issues Found
                  </h4>
                  <button
                    onClick={downloadErrors}
                    className="text-red-700 hover:text-red-900 hover:bg-red-100 flex items-center gap-2 text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Report
                  </button>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                  {validationResult.errors.slice(0, 10).map((error, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-lg p-3 text-sm border border-red-100 hover:border-red-300 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">
                            Line {error.lineNumber}:{" "}
                            <span className="text-red-600">{error.field}</span>
                          </p>
                          <p className="text-red-700 mt-1 text-xs">
                            {error.issue}
                          </p>
                        </div>
                        {error.fixable && (
                          <span className="bg-yellow-100 text-yellow-800 text-xs px-2.5 py-1 rounded-full font-medium whitespace-nowrap">
                            Fixable
                          </span>
                        )}
                      </div>
                      {error.suggestion && (
                        <p className="text-gray-600 text-xs mt-2 pl-4 border-l-2 border-blue-300">
                          💡 {error.suggestion}
                        </p>
                      )}
                    </div>
                  ))}
                  {validationResult.errors.length > 10 && (
                    <p className="text-red-700 text-xs font-semibold p-3 bg-red-100 rounded-lg">
                      +{validationResult.errors.length - 10} more errors
                      (download report to see all)
                    </p>
                  )}
                </div>

                {validationResult.errors.some((e) => e.fixable) && (
                  <button
                    onClick={applyAutoFixes}
                    disabled={loading}
                    className="mt-4 flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
                  >
                    <Zap className="w-4 h-4" />
                    {loading ? "Fixing..." : "Apply Auto-Fixes"}
                  </button>
                )}
              </div>
            )}

            {/* Warnings Section */}
            {validationResult.warnings.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4">
                {validationResult.warnings.map((warning, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <p className="text-yellow-800 text-sm">{warning}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 justify-end pt-6 border-t border-gray-200">
              <button
                onClick={() => setStep("upload")}
                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-semibold"
              >
                Change File
              </button>
              <button
                onClick={() => setStep("review")}
                disabled={!validationResult.valid}
                className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-semibold flex items-center gap-2"
              >
                {validationResult.valid ? (
                  <>
                    Proceed
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  "Fix Errors First"
                )}
              </button>
            </div>
          </div>
        )}

        {/* Review Step */}
        {step === "review" && validationResult && (
          <div className="space-y-6">
            {/* Success Message */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-300 rounded-2xl p-6 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-green-100 rounded-lg">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <h3 className="font-bold text-green-900 text-lg">
                  Ready to Import
                </h3>
                <p className="text-green-700 text-sm mt-1">
                  Your CSV file has been validated and is ready for import
                </p>
              </div>
            </div>

            {/* Import Summary Card */}
            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-primary-100 rounded-lg">
                  <BarChart3 className="w-5 h-5 text-primary-600" />
                </div>
                <h4 className="font-bold text-gray-900 text-lg">
                  Import Summary
                </h4>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                  <dt className="text-gray-600 text-xs font-semibold uppercase tracking-wide">
                    File Name
                  </dt>
                  <dd className="text-gray-900 font-bold mt-2 truncate">
                    {fileName}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-600 text-xs font-semibold uppercase tracking-wide">
                    Payments
                  </dt>
                  <dd className="text-gray-900 font-bold mt-2 text-xl">
                    {validationResult.validRows}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-600 text-xs font-semibold uppercase tracking-wide">
                    Recipients
                  </dt>
                  <dd className="text-gray-900 font-bold mt-2 text-xl">
                    {validationResult.statistics.recipientCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-600 text-xs font-semibold uppercase tracking-wide">
                    Amount
                  </dt>
                  <dd className="text-gray-900 font-bold mt-2">
                    MWK{" "}
                    {(
                      validationResult.statistics.totalAmount / 1000000
                    ).toFixed(1)}
                    M
                  </dd>
                </div>
              </div>
            </div>

            {/* Processing Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-blue-600 text-xs font-semibold uppercase mb-2">
                  Processing Time
                </p>
                <p className="text-xl font-bold text-blue-900">
                  {validationResult.statistics.estimatedDuration}
                </p>
              </div>
              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <p className="text-green-600 text-xs font-semibold uppercase mb-2">
                  Success Rate
                </p>
                <p className="text-xl font-bold text-green-900">100%</p>
              </div>
              <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
                <p className="text-purple-600 text-xs font-semibold uppercase mb-2">
                  Validation Status
                </p>
                <p className="text-xl font-bold text-purple-900">Valid</p>
              </div>
            </div>

            {/* Import Actions */}
            <div className="flex gap-3 justify-end pt-6 border-t border-gray-200">
              <button
                onClick={() => setStep("preview")}
                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-semibold"
              >
                Back
              </button>
              <button
                onClick={handleImport}
                disabled={loading}
                className="px-8 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-bold flex items-center gap-2 shadow-lg hover:shadow-xl"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    Import Now
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
