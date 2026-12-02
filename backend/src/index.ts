import { createApp } from "@/app";
import { config } from "@/config/index";
import prisma from "@/config/db";
import { providerInitializationService } from "@/services/provider-initialization.service";
import ProviderHealthService from "@/services/provider-health.service";
import NotificationService from "@/services/notification.service";
import BatchSchedulingService from "@/services/batch-scheduling.service";
import { circuitBreakerManager } from "@/services/circuit-breaker.service";
import { reconciliationService } from "@/services/reconciliation-enhanced.service";
import { logger } from "@/utils/logger";

async function main() {
  const app = createApp();

  // Test database connection
  try {
    await prisma.$queryRaw`SELECT 1`;
    logger.info("Database connected");
  } catch (error) {
    logger.error("Database connection failed:", error);
    process.exit(1);
  }

  // Initialize providers from database
  try {
    await providerInitializationService.initializeProvidersFromDatabase();
    logger.info("Providers initialized");
  } catch (error) {
    logger.warn("Provider initialization failed:", error);
    // Don't exit - allow app to run without providers
  }

  // Initialize provider health monitoring
  try {
    ProviderHealthService.startHealthMonitoring();
    logger.info("Provider health monitoring started");
  } catch (error) {
    logger.warn("Failed to start health monitoring:", error);
  }

  // Initialize email notifications
  try {
    NotificationService.initializeEmail();
    logger.info("Email notifications initialized");
  } catch (error) {
    logger.warn("Failed to initialize email notifications:", error);
  }

  // Initialize batch scheduling
  try {
    await BatchSchedulingService.initializeSchedules();
    logger.info("Batch scheduling initialized");
  } catch (error) {
    logger.warn("Failed to initialize batch scheduling:", error);
  }

  // Initialize circuit breaker manager (for provider resilience)
  try {
    logger.info("Circuit breaker manager initialized");
  } catch (error) {
    logger.warn("Failed to initialize circuit breaker:", error);
  }

  // Initialize daily reconciliation job
  try {
    // Schedule reconciliation to run daily at 2 AM
    setInterval(async () => {
      try {
        const now = new Date();
        if (now.getHours() === 2 && now.getMinutes() === 0) {
          logger.info("Running daily reconciliation job");
          const pendingReconciliations =
            await reconciliationService.getPendingReconciliations(1000);
          for (const rec of pendingReconciliations) {
            await reconciliationService.reconcilePayment(rec.paymentId);
          }
          logger.info(
            `Daily reconciliation completed: ${pendingReconciliations.length} items processed`,
          );
        }
      } catch (error) {
        logger.error("Daily reconciliation job failed:", error);
      }
    }, 60000); // Check every minute
    logger.info("Daily reconciliation job scheduled");
  } catch (error) {
    logger.warn("Failed to initialize reconciliation job:", error);
  }

  // Start server
  app.listen(config.port, () => {
    logger.info(`Server running on port ${config.port}`);
    logger.info(`Environment: ${config.env}`);
  });
}

main().catch((error) => {
  logger.error("Fatal error:", error);
  process.exit(1);
});
