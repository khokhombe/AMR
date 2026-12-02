/**
 * Export utilities for data formats (CSV, JSON)
 */

export interface ExportOptions {
  filename?: string;
  includeHeaders?: boolean;
}

/**
 * Export data as CSV
 */
export function exportToCSV(
  data: any[],
  columns?: string[],
  options: ExportOptions = {},
) {
  const {
    filename = `export-${new Date().toISOString().split("T")[0]}.csv`,
    includeHeaders = true,
  } = options;

  if (data.length === 0) return;

  // Get headers from data keys or use provided columns
  const headers = columns || Object.keys(data[0]);

  // Build CSV content
  let csv = "";

  if (includeHeaders) {
    csv += headers.map((h) => `"${h}"`).join(",") + "\n";
  }

  // Add data rows
  csv += data
    .map((row) =>
      headers
        .map((header) => {
          const value = row[header];
          // Handle special cases
          if (value === null || value === undefined) return '""';
          if (typeof value === "string" && value.includes(",")) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return `"${value}"`;
        })
        .join(","),
    )
    .join("\n");

  // Download file
  downloadFile(csv, filename, "text/csv");
}

/**
 * Export data as JSON
 */
export function exportToJSON(data: any[], options: ExportOptions = {}) {
  const filename =
    options.filename || `export-${new Date().toISOString().split("T")[0]}.json`;
  const json = JSON.stringify(data, null, 2);
  downloadFile(json, filename, "application/json");
}

/**
 * Helper function to trigger file download
 */
function downloadFile(content: string, filename: string, mimeType: string) {
  const element = document.createElement("a");
  element.setAttribute(
    "href",
    `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`,
  );
  element.setAttribute("download", filename);
  element.style.display = "none";
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
}

/**
 * Format data for export with readable column names
 */
export function formatDataForExport(
  data: any[],
  columnMapping?: Record<string, string>,
): any[] {
  return data.map((row) => {
    const formatted: Record<string, any> = {};
    Object.entries(row).forEach(([key, value]) => {
      const displayKey = columnMapping?.[key] || key;
      formatted[displayKey] = value;
    });
    return formatted;
  });
}
