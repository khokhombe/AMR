import dotenv from "dotenv";

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "3000", 10),

  // Database
  databaseUrl: process.env.DATABASE_URL,

  // JWT
  jwtSecret: process.env.JWT_SECRET || "your-secret-key",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",

  // Airtel Gateway
  airtelApiUrl: process.env.AIRTEL_API_URL || "https://api.airtel.com",
  airtelApiKey: process.env.AIRTEL_API_KEY,
  airtelMerchantId: process.env.AIRTEL_MERCHANT_ID,

  // Test/Mock Provider Credentials
  testAirtelApiKey: process.env.TEST_AIRTEL_API_KEY || "test-key-dev-12345",
  testAirtelMerchantId:
    process.env.TEST_AIRTEL_MERCHANT_ID || "test-merchant-dev-001",
  useMockProviders:
    process.env.USE_MOCK_PROVIDERS === "true" ||
    process.env.NODE_ENV === "development",

  // SMS Gateway (Africa's Talking)
  africasTalkingApiKey: process.env.AFRICAS_TALKING_API_KEY || "",
  africasTalkingUsername: process.env.AFRICAS_TALKING_USERNAME || "",
  africasTalkingPhoneNumber: process.env.AFRICAS_TALKING_PHONE_NUMBER || "",
  africasTalkingBaseUrl: process.env.AFRICAS_TALKING_BASE_URL || "",
  useSMSFallback: process.env.USE_SMS_FALLBACK === "true",

  // Africa's Talking webhook verification
  africasTalking: {
    webhookSecret: process.env.AFRICAS_TALKING_WEBHOOK_SECRET,
  },

  // Field-level encryption
  encryptionKey: process.env.ENCRYPTION_KEY,

  // File Upload
  uploadDir: process.env.UPLOAD_DIR || "./uploads",
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE || "10485760", 10), // 10MB default

  // CORS - Allow local dev origins and any configured override
  corsOrigin: process.env.CORS_ORIGIN || [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ],

  // Sentry
  sentryDsn: process.env.SENTRY_DSN,

  // Logging
  logLevel: process.env.LOG_LEVEL || "info",
};

// Validate required env vars
const requiredEnvVars = ["DATABASE_URL"];
const missingEnvVars = requiredEnvVars.filter((envVar) => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missingEnvVars.join(", ")}`,
  );
}
