/**
 * Crypto Service
 * Field-level encryption for sensitive data (phone numbers, financial details)
 *
 * Uses AES-256-GCM for encryption with env-based key management.
 * Provides searchable hashes for encrypted fields that need lookups.
 */

import crypto from "crypto";
import { config } from "@/config";

// AES-256-GCM constants
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const SALT_LENGTH = 32;

export class CryptoService {
  private encryptionKey: Buffer;
  private searchKey: Buffer;

  constructor() {
    // Derive encryption key from env secret
    const masterSecret = config.encryptionKey || process.env.ENCRYPTION_KEY;
    if (!masterSecret) {
      throw new Error(
        "ENCRYPTION_KEY environment variable is required for field-level encryption",
      );
    }

    // Derive a 32-byte key for AES-256
    this.encryptionKey = crypto.scryptSync(masterSecret, "amr-encryption-v1", 32);
    // Derive a separate key for searchable hashes
    this.searchKey = crypto.scryptSync(masterSecret, "amr-search-v1", 32);
  }

  /**
   * Encrypt a plaintext string using AES-256-GCM
   * Returns: base64 encoded string containing IV + Auth Tag + Ciphertext
   */
  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, this.encryptionKey, iv);

    let encrypted = cipher.update(plaintext, "utf8", "hex");
    encrypted += cipher.final("hex");

    const authTag = cipher.getAuthTag();

    // Combine IV + Auth Tag + Ciphertext for storage
    const combined = Buffer.concat([
      iv,
      authTag,
      Buffer.from(encrypted, "hex"),
    ]);

    return combined.toString("base64");
  }

  /**
   * Decrypt an AES-256-GCM encrypted string
   * Input: base64 encoded string containing IV + Auth Tag + Ciphertext
   * Returns: original plaintext string
   */
  decrypt(encryptedBase64: string): string {
    const combined = Buffer.from(encryptedBase64, "base64");

    const iv = combined.subarray(0, IV_LENGTH);
    const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const ciphertext = combined.subarray(IV_LENGTH + TAG_LENGTH);

    const decipher = crypto.createDecipheriv(ALGORITHM, this.encryptionKey, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertext, undefined, "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
  }

  /**
   * Create a searchable HMAC hash of a value
   * Uses HMAC-SHA256 with a separate key for consistent hashing
   * This allows exact-match lookups on encrypted fields without decryption
   */
  createSearchHash(value: string): string {
    // Normalize phone numbers before hashing (strip spaces, dashes, + prefix)
    const normalized = this.normalizeForSearch(value);
    return crypto
      .createHmac("sha256", this.searchKey)
      .update(normalized)
      .digest("hex");
  }

  /**
   * Normalize a value for consistent search hashing
   */
  private normalizeForSearch(value: string): string {
    // Strip common phone number formatting
    return value
      .replace(/[\s\-()]/g, "")
      .replace(/^\+/, "")
      .toLowerCase()
      .trim();
  }

  /**
   * Encrypt a phone number and generate its search hash
   * Returns both encrypted value and search hash
   */
  encryptPhone(phoneNumber: string): {
    encrypted: string;
    searchHash: string;
  } {
    return {
      encrypted: this.encrypt(phoneNumber),
      searchHash: this.createSearchHash(phoneNumber),
    };
  }

  /**
   * Decrypt a phone number
   */
  decryptPhone(encryptedPhone: string): string {
    return this.decrypt(encryptedPhone);
  }

  /**
   * Encrypt a financial amount and generate its search hash
   */
  encryptAmount(amount: number): {
    encrypted: string;
    searchHash: string;
  } {
    const amountStr = amount.toFixed(2);
    return {
      encrypted: this.encrypt(amountStr),
      searchHash: this.createSearchHash(amountStr),
    };
  }

  /**
   * Decrypt a financial amount
   */
  decryptAmount(encryptedAmount: string): number {
    return parseFloat(this.decrypt(encryptedAmount));
  }
}

// Singleton instance
let cryptoServiceInstance: CryptoService | null = null;

export function getCryptoService(): CryptoService {
  if (!cryptoServiceInstance) {
    cryptoServiceInstance = new CryptoService();
  }
  return cryptoServiceInstance;
}
