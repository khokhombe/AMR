/**
 * Normalize Malawi phone number to standard format (265XXXXXXXXX)
 */
export function normalizePhoneNumber(phoneNumber: string): string {
  // Remove all non-digits
  const cleaned = phoneNumber.replace(/\D/g, "");

  // If starts with 0, assume Malawi and add country code
  if (cleaned.startsWith("0")) {
    return "265" + cleaned.substring(1);
  }

  // If already has country code, keep it
  if (cleaned.startsWith("265")) {
    return cleaned;
  }

  // If 10 digits (no country code), assume Malawi
  if (cleaned.length === 10) {
    return "265" + cleaned;
  }

  return cleaned;
}

/**
 * Format amount to 2 decimal places
 */
export function formatAmount(amount: number): string {
  return amount.toFixed(2);
}

/**
 * Generate a unique reference ID
 */
export function generateReference(batchId: string, index: number): string {
  return `${batchId}-${Date.now()}-${index}`;
}

/**
 * Format currency for display (MWK)
 */
export function formatCurrency(amount: number): string {
  return `MWK ${Number(amount).toLocaleString("en-MW", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Calculate percentage
 */
export function calculatePercentage(part: number, whole: number): number {
  if (whole === 0) return 0;
  return parseFloat(((part / whole) * 100).toFixed(2));
}
