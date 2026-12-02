/**
 * Provider Initialization Service
 * Loads and initializes providers from database during app startup
 * Manages provider lifecycle for the entire application
 */

import { ProviderConfig, ProviderType } from "@/types/provider.types";
import { providerRegistry } from "@/services/provider-registry.service";
import { airtelMoneyProvider } from "@/providers/airtel";
import { mockProvider } from "@/providers/mock/mock-provider";
import { config } from "@/config/index";
import prisma from "@/config/db";
import { logger } from "@/utils/logger";

class ProviderInitializationService {
  /**
   * Initialize all providers from database
   * Called during application startup
   */
  async initializeProvidersFromDatabase(): Promise<void> {
    try {
      logger.info("Initializing providers from database...");

      // Get all enabled providers from database
      const dbProviders = await prisma.provider.findMany({
        where: { enabled: true },
      });

      if (dbProviders.length === 0) {
        logger.warn("No providers configured in database");
        return;
      }

      // Load each provider
      for (const dbProvider of dbProviders) {
        try {
          await this.loadProvider(dbProvider);
        } catch (error) {
          logger.error(
            `Failed to load provider ${dbProvider.id}:`,
            error instanceof Error ? error.message : error,
          );
        }
      }

      logger.info(
        `Successfully initialized ${providerRegistry.getProviderCount()} provider(s)`,
      );
    } catch (error) {
      logger.error(
        "Failed to initialize providers:",
        error instanceof Error ? error.message : error,
      );
      throw error;
    }
  }

  /**
   * Load a single provider and register it
   * Public so it can be called from other services (e.g., on-demand in provider-controller)
   */
  async loadProvider(
    dbProvider: any /* ProviderRecord from DB */,
  ): Promise<void> {
    // Skip providers without credentials
    if (
      !dbProvider.credentials ||
      Object.keys(dbProvider.credentials).length === 0
    ) {
      logger.warn(
        `Skipping provider ${dbProvider.id} - no credentials configured`,
      );
      return;
    }

    const providerConfig: ProviderConfig = {
      providerId: dbProvider.id,
      type: dbProvider.type as ProviderType,
      name: dbProvider.name,
      enabled: dbProvider.enabled,
      isDefault: dbProvider.isDefault,
      baseUrl: dbProvider.apiUrl,
      webhookSecret: dbProvider.webhookSecret,
      webhookUrl: dbProvider.webhookUrl,
      credentials: dbProvider.credentials as any,
      rateLimit: dbProvider.rateLimit as any,
      metadata: dbProvider.metadata as any,
      logoUrl: dbProvider.logoUrl,
      description: dbProvider.description,
      supportedCountries: dbProvider.supportedCountries as string[],
      createdAt: dbProvider.createdAt,
      updatedAt: dbProvider.updatedAt,
      lastHealthCheck: dbProvider.lastHealthCheck,
      healthStatus: dbProvider.healthStatus,
    };

    // Get provider implementation based on type
    let providerInstance;

    switch (dbProvider.type) {
      case ProviderType.AIRTEL_MONEY:
        // Use mock provider in development if enabled
        providerInstance = config.useMockProviders
          ? mockProvider
          : airtelMoneyProvider;
        break;
      // Add other providers as they're implemented
      // case ProviderType.TNM_MPAMBA:
      //   providerInstance = tnmMpambaProvider;
      //   break;
      default:
        throw new Error(`Unsupported provider type: ${dbProvider.type}`);
    }

    // Initialize provider
    await providerInstance.initialize(providerConfig);

    // Register in registry
    providerRegistry.registerProvider(
      dbProvider.id,
      providerInstance,
      providerConfig,
    );

    logger.info(
      `Loaded provider: ${providerConfig.name} (${providerConfig.type})${config.useMockProviders ? " [MOCK]" : ""}`,
    );
  }
}

export const providerInitializationService =
  new ProviderInitializationService();
export default ProviderInitializationService;
