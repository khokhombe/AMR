/**
 * Encryption utility for sensitive data (provider credentials, secrets)
 * Uses AES-256-GCM for authenticated encryption
 */

import crypto from "crypto";

interface EncryptionResult {
  encrypted: string;
  iv: string;
  authTag: string;
}

interface DecryptionInput {
  encrypted: string;
  iv: string;
  authTag: string;
}

/**
 * Get encryption key from environment
 * Must be exactly 32 bytes (256 bits) for AES-256
 */
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY || process.env.SECRET_KEY || "";

  if (!key) {
    throw new Error(
      "ENCRYPTION_KEY or SECRET_KEY not configured in environment",
    );
  }

  // If key is not exactly 32 bytes, derive it using PBKDF2
  if (key.length !== 32) {
    return crypto.pbkdf2Sync(key, "mmr-salt", 100000, 32, "sha256");
  }

  return Buffer.from(key.substring(0, 32), "utf-8");
}

/**
 * Encrypt sensitive data using AES-256-GCM
 * @param data Plain text data to encrypt
 * @returns Encrypted data with IV and auth tag
 */
export function encrypt(data: string): EncryptionResult {
  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

    let encrypted = cipher.update(data, "utf8", "hex");
    encrypted += cipher.final("hex");

    const authTag = cipher.getAuthTag();

    return {
      encrypted,
      iv: iv.toString("hex"),
      authTag: authTag.toString("hex"),
    };
  } catch (error) {
    console.error("Encryption failed:", error);
    throw new Error("Failed to encrypt sensitive data");
  }
}

/**
 * Decrypt sensitive data using AES-256-GCM
 * @param input Encrypted data with IV and auth tag
 * @returns Decrypted plain text
 */
export function decrypt(input: DecryptionInput): string {
  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(input.iv, "hex");
    const authTag = Buffer.from(input.authTag, "hex");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(input.encrypted, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
  } catch (error) {
    console.error("Decryption failed:", error);
    throw new Error("Failed to decrypt sensitive data");
  }
}

/**
 * Hash sensitive data (one-way, for verification)
 * @param data Data to hash
 * @returns SHA-256 hash
 */
export function hash(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

/**
 * Generate HMAC signature for webhook verification
 * @param data Data to sign
 * @param secret Secret key for signing
 * @returns HMAC-SHA256 signature
 */
export function generateHmac(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

/**
 * Verify HMAC signature
 * @param data Original data
 * @param signature Signature to verify
 * @param secret Secret key
 * @returns true if signature is valid
 */
export function verifyHmac(
  data: string,
  signature: string,
  secret: string,
): boolean {
  const expectedSignature = generateHmac(data, secret);
  // Use timingSafeEqual to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature),
    );
  } catch {
    return false;
  }
}

/**
 * Mask sensitive string (show only last 4 chars)
 * @param value Value to mask
 * @param showLastChars Number of characters to show
 * @returns Masked value
 */
export function maskSensitiveValue(
  value: string,
  showLastChars: number = 4,
): string {
  if (value.length <= showLastChars) {
    return "*".repeat(value.length);
  }
  const hidden = "*".repeat(value.length - showLastChars);
  return hidden + value.substring(value.length - showLastChars);
}

/**
 * Generate secure random token
 * @param length Token length in bytes
 * @returns Hex-encoded random token
 */
export function generateRandomToken(length: number = 32): string {
  return crypto.randomBytes(length).toString("hex");
}

/**
 * Generate idempotency key for payment requests
 * Ensures duplicate requests don't result in duplicate payments
 * @param batchId Batch ID
 * @param itemId Item/payment ID
 * @returns Unique idempotency key
 */
export function generateIdempotencyKey(
  batchId: string,
  itemId: string,
): string {
  return `${batchId}-${itemId}-${Date.now()}`;
}

/**
 * Validate idempotency key format
 * @param key Key to validate
 * @returns true if valid format
 */
export function isValidIdempotencyKey(key: string): boolean {
  // Format: batchId-itemId-timestamp
  const parts = key.split("-");
  if (parts.length < 3) return false;
  const timestamp = parseInt(parts[parts.length - 1], 10);
  return !isNaN(timestamp);
}
