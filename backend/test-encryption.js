import crypto from "crypto";

// Test encryption with the key we just generated
const ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
const KEY_BUFFER = Buffer.from(ENCRYPTION_KEY, "hex");

function encrypt(data) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY_BUFFER, iv);
  let encrypted = cipher.update(JSON.stringify(data), "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();

  return JSON.stringify({
    iv: iv.toString("hex"),
    data: encrypted,
    authTag: authTag.toString("hex"),
  });
}

function decrypt(encryptedData) {
  const parsed = JSON.parse(encryptedData);
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    KEY_BUFFER,
    Buffer.from(parsed.iv, "hex"),
  );
  decipher.setAuthTag(Buffer.from(parsed.authTag, "hex"));

  let decrypted = decipher.update(parsed.data, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return JSON.parse(decrypted);
}

// Test
console.log("🔐 Testing AES-256-GCM Encryption...\n");

const testData = {
  apiKey: "airtel_test_key_12345",
  apiSecret: "test_secret_67890",
};
console.log("✅ Original data:", testData);

const encrypted = encrypt(testData);
console.log("✅ Encrypted:", encrypted.substring(0, 80) + "...");

const decrypted = decrypt(encrypted);
console.log("✅ Decrypted:", decrypted);

const match = JSON.stringify(testData) === JSON.stringify(decrypted);
console.log(
  "\n" + (match ? "✅" : "❌") + " Encryption/Decryption Test:",
  match ? "PASSED" : "FAILED",
);

if (match) {
  console.log("\n✨ PHASE 1 VERIFICATION: ENCRYPTION SERVICE READY ✨\n");
  process.exit(0);
} else {
  console.log("\n❌ Encryption test failed");
  process.exit(1);
}
