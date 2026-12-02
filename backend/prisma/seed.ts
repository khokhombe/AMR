import prisma from "@/config/db";
import bcrypt from "bcrypt";

async function seed() {
  console.log("Seeding database...");

  // Create test users
  const adminPassword = await bcrypt.hash("admin123", 10);
  const financePassword = await bcrypt.hash("finance123", 10);
  const viewerPassword = await bcrypt.hash("viewer123", 10);

  await prisma.user.createMany({
    data: [
      {
        email: "admin@amr.mw",
        password: adminPassword,
        firstName: "Admin",
        lastName: "User",
        role: "ADMIN",
      },
      {
        email: "finance@amr.mw",
        password: financePassword,
        firstName: "Finance",
        lastName: "Officer",
        role: "FINANCE",
      },
      {
        email: "viewer@amr.mw",
        password: viewerPassword,
        firstName: "Viewer",
        lastName: "User",
        role: "VIEWER",
      },
    ],
    skipDuplicates: true,
  });

  // Create test providers with mock credentials for development
  const testCredentials = {
    apiKey: process.env.TEST_AIRTEL_API_KEY || "test-key-dev-12345",
    merchantId: process.env.TEST_AIRTEL_MERCHANT_ID || "test-merchant-dev-001",
  };

  await prisma.provider.createMany({
    data: [
      {
        type: "AIRTEL_MONEY",
        name: "Airtel Money (Test)",
        enabled: true,
        isDefault: true,
        apiUrl: "https://api.airtel.com/v1",
        credentials: testCredentials,
        description: "Test Airtel Money provider with mock credentials",
        supportedCountries: ["MW", "TZ", "ZM"],
        logoUrl: "https://www.airtelmalawi.mw/images/airtel-logo.png",
      },
    ],
    skipDuplicates: true,
  });

  console.log("✓ Database seeded successfully");
  console.log("\nTest Users:");
  console.log("  Admin: admin@amr.mw / admin123");
  console.log("  Finance: finance@amr.mw / finance123");
  console.log("  Viewer: viewer@amr.mw / viewer123");
  console.log("\nTest Providers:");
  console.log("  Airtel Money (Test) - Using mock credentials in development");
  console.log(`    API Key: ${testCredentials.apiKey}`);
  console.log(`    Merchant ID: ${testCredentials.merchantId}`);

  await prisma.$disconnect();
}

seed().catch((error) => {
  console.error("Seed error:", error);
  process.exit(1);
});
