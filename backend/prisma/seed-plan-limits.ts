import { PrismaClient, SubscriptionPlan } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const plans = [
    {
      plan: SubscriptionPlan.FREE,
      priceMonthly: 99,
      maxUsers: 2,
      maxTransactions: 1000,
      maxBatchSize: 100,
      maxProviders: 2,
      apiAccess: false,
      whiteLabel: false,
      slaPercent: null,
      features: ["basic_reconciliation", "csv_export", "email_support", "basic_dashboard"],
    },
    {
      plan: SubscriptionPlan.PROFESSIONAL,
      priceMonthly: 299,
      maxUsers: 10,
      maxTransactions: 50000,
      maxBatchSize: 5000,
      maxProviders: 999, // "All"
      apiAccess: true,
      whiteLabel: false,
      slaPercent: 99,
      features: ["advanced_reconciliation", "excel_pdf_export", "priority_support", "advanced_analytics", "custom_reports", "team_management", "payments_send", "approval_workflows"],
    },
    {
      plan: SubscriptionPlan.ENTERPRISE,
      priceMonthly: 0, // Custom pricing
      maxUsers: 999999, // Unlimited
      maxTransactions: null, // Unlimited
      maxBatchSize: 999999, // Unlimited
      maxProviders: 999, // All
      apiAccess: true,
      whiteLabel: true,
      slaPercent: 99.9,
      features: ["advanced_reconciliation", "all_exports", "24_7_support", "custom_analytics", "advanced_security", "api_access", "dedicated_account_manager", "custom_integrations", "payments_send", "approval_workflows"],
    },
  ];

  for (const plan of plans) {
    await prisma.planLimit.upsert({
      where: { plan: plan.plan },
      update: plan,
      create: plan,
    });
    console.log(`Seeded plan limit for ${plan.plan}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
