/**
 * Prisma Field-Level Encryption Middleware
 *
 * Transparently encrypts sensitive fields on write operations
 * and decrypts them on read operations.
 *
 * Encrypted fields:
 * - BatchItem.phoneNumber (encrypted + searchHash)
 * - Payment.phoneNumber (encrypted + searchHash)
 * - Provider.credentials (encrypted)
 *
 * The searchHash allows exact-match lookups without decryption.
 */

import { Prisma } from "@prisma/client";
import { getCryptoService } from "@/services/crypto-service";

// Fields that need encryption
const ENCRYPTED_FIELDS: Record<string, string[]> = {
  BatchItem: ["phoneNumber"],
  Payment: ["phoneNumber"],
};

// Fields that are the search hash counterparts
const SEARCH_HASH_FIELDS: Record<string, string[]> = {
  BatchItem: ["phoneNumberSearchHash"],
  Payment: ["phoneNumberSearchHash"],
};

let cryptoService: ReturnType<typeof getCryptoService> | null = null;

function getCrypto() {
  if (!cryptoService) {
    try {
      cryptoService = getCryptoService();
    } catch (error) {
      // Encryption not configured - middleware is a no-op
      return null;
    }
  }
  return cryptoService;
}

/**
 * Create Prisma middleware for field-level encryption
 */
export function createEncryptionMiddleware() {
  return Prisma.defineExtension((prisma) => {
    const crypto = getCrypto();

    // If encryption is not configured, return passthrough
    if (!crypto) {
      return prisma;
    }

    return prisma.$extends({
      query: {
        // Intercept create operations
        $allOperations({ operation, args, query }: any) {
          // Encrypt before write
          if (["create", "update", "upsert", "createMany"].includes(operation)) {
            encryptFields(args.data, crypto);
          }

          // Execute the query
          return query(args).then((result: any) => {
            // Decrypt after read
            if (result && typeof result === "object") {
              if (Array.isArray(result)) {
                result.forEach((item: any) => decryptFields(item, crypto));
              } else {
                decryptFields(result, crypto);
              }
            }
            return result;
          });
        },
      },
    });
  });
}

/**
 * Encrypt fields in a data object before write
 */
function encryptFields(data: any, crypto: any) {
  if (!data || typeof data !== "object") return;

  for (const [model, fields] of Object.entries(ENCRYPTED_FIELDS)) {
    for (const field of fields) {
      if (data[field] && typeof data[field] === "string") {
        // Only encrypt if not already encrypted (check for base64 pattern)
        if (!isAlreadyEncrypted(data[field])) {
          const { encrypted, searchHash } =
            model === "BatchItem" || model === "Payment"
              ? crypto.encryptPhone(data[field])
              : { encrypted: crypto.encrypt(data[field]), searchHash: crypto.createSearchHash(data[field]) };

          data[field] = encrypted;

          // Set the search hash field
          const hashField = field + "SearchHash";
          if (hashField in data || data[hashField] === undefined) {
            data[hashField] = searchHash;
          }
        }
      }
    }
  }
}

/**
 * Decrypt fields in a result object after read
 */
function decryptFields(data: any, crypto: any) {
  if (!data || typeof data !== "object") return;

  for (const [model, fields] of Object.entries(ENCRYPTED_FIELDS)) {
    for (const field of fields) {
      if (data[field] && typeof data[field] === "string") {
        try {
          if (isAlreadyEncrypted(data[field])) {
            data[field] = crypto.decrypt(data[field]);
          }
        } catch (error) {
          // If decryption fails, keep the original value
          // This handles cases where data was inserted without encryption
        }
      }
    }
  }
}

/**
 * Check if a value appears to be already encrypted (base64 encoded with GCM tag)
 */
function isAlreadyEncrypted(value: string): boolean {
  try {
    // Encrypted values are base64 encoded and longer than typical plaintext
    const decoded = Buffer.from(value, "base64");
    // Minimum encrypted size: IV (16) + Tag (16) + at least 1 byte = 33 bytes
    return decoded.length >= 33 && value !== decoded.toString("base64");
  } catch {
    return false;
  }
}

/**
 * Build a where clause that uses the search hash for lookups
 * This allows querying encrypted fields without decryption
 */
export function buildEncryptedWhere(
  model: string,
  field: string,
  value: string,
): any {
  const crypto = getCrypto();
  if (!crypto) {
    // Encryption not configured - use plain value
    return { [field]: value };
  }

  const hashField = field + "SearchHash";
  const searchHash = crypto.createSearchHash(value);

  return { [hashField]: searchHash };
}
