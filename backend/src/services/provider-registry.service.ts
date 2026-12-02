/**
 * Provider Registry Service
 * Manages provider lifecycle: loading, initialization, configuration, and access
 * Central hub for provider-agnostic core platform to interact with providers
 */

import {
  IPaymentProvider,
  ProviderConfig,
  ProviderType,
} from "@/types/provider.types";
import { AppError } from "@/utils/errors";

class ProviderRegistryService {
  private providers: Map<string, IPaymentProvider> = new Map();
  private configs: Map<string, ProviderConfig> = new Map();
  private defaultProviderId?: string;

  /**
   * Register a provider module
   * Called during app initialization for each installed provider
   */
  registerProvider(
    providerId: string,
    provider: IPaymentProvider,
    config: ProviderConfig,
  ): void {
    if (this.providers.has(providerId)) {
      throw new Error(
        `Provider ${providerId} already registered. Unregister first.`,
      );
    }

    this.providers.set(providerId, provider);
    this.configs.set(providerId, config);

    if (config.isDefault) {
      this.defaultProviderId = providerId;
    }
  }

  /**
   * Unregister a provider
   */
  unregisterProvider(providerId: string): void {
    if (!this.providers.has(providerId)) {
      throw new Error(`Provider ${providerId} not registered`);
    }

    this.providers.delete(providerId);
    this.configs.delete(providerId);

    if (this.defaultProviderId === providerId) {
      this.defaultProviderId = undefined;
    }
  }

  /**
   * Get a provider by ID
   * Throws error if provider not found or disabled
   */
  getProvider(providerId: string): IPaymentProvider {
    const config = this.configs.get(providerId);

    if (!config) {
      throw new AppError(404, `Provider ${providerId} not registered`);
    }

    if (!config.enabled) {
      throw new AppError(503, `Provider ${providerId} is disabled`);
    }

    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new AppError(500, `Provider module for ${providerId} not loaded`);
    }

    return provider;
  }

  /**
   * Get provider configuration
   */
  getConfig(providerId: string): ProviderConfig {
    const config = this.configs.get(providerId);
    if (!config) {
      throw new AppError(500, `Provider config for ${providerId} not found`);
    }
    return config;
  }

  /**
   * Get all registered providers
   * Returns only enabled providers by default
   */
  getAllProviders(includeDisabled: boolean = false): {
    id: string;
    provider: IPaymentProvider;
    config: ProviderConfig;
  }[] {
    const result = [];

    for (const [providerId, provider] of this.providers) {
      const config = this.configs.get(providerId);
      if (!config) continue;

      if (!config.enabled && !includeDisabled) continue;

      result.push({ id: providerId, provider, config });
    }

    return result;
  }

  /**
   * Get default provider
   * Used when batch creation doesn't specify a provider
   */
  getDefaultProvider(): IPaymentProvider {
    if (!this.defaultProviderId) {
      throw new AppError(500, "No default provider configured");
    }

    return this.getProvider(this.defaultProviderId);
  }

  /**
   * Get default provider ID
   */
  getDefaultProviderId(): string | undefined {
    return this.defaultProviderId;
  }

  /**
   * Set default provider
   */
  setDefaultProvider(providerId: string): void {
    if (!this.configs.has(providerId)) {
      throw new AppError(404, `Provider ${providerId} not found`);
    }

    this.defaultProviderId = providerId;
  }

  /**
   * Update provider configuration
   * Used when admin changes provider settings in Settings → Providers
   */
  updateConfig(providerId: string, newConfig: Partial<ProviderConfig>): void {
    const current = this.configs.get(providerId);
    if (!current) {
      throw new AppError(404, `Provider ${providerId} not found`);
    }

    const updated: ProviderConfig = {
      ...current,
      ...newConfig,
      providerId: current.providerId, // Immutable
      type: current.type, // Immutable
    };

    this.configs.set(providerId, updated);
  }

  /**
   * Check if a provider is registered and enabled
   */
  isProviderAvailable(providerId: string): boolean {
    const config = this.configs.get(providerId);
    return config ? config.enabled : false;
  }

  /**
   * Get all providers of a specific type
   */
  getProvidersByType(type: ProviderType): {
    id: string;
    provider: IPaymentProvider;
    config: ProviderConfig;
  }[] {
    return this.getAllProviders().filter((p) => p.config.type === type);
  }

  /**
   * Count providers
   */
  getProviderCount(includeDisabled: boolean = false): number {
    return this.getAllProviders(includeDisabled).length;
  }

  /**
   * Clear all providers (for testing)
   */
  clear(): void {
    this.providers.clear();
    this.configs.clear();
    this.defaultProviderId = undefined;
  }

  /**
   * Get provider health statuses
   * Used for dashboard monitoring
   */
  async getHealthStatuses(): Promise<
    {
      providerId: string;
      name: string;
      type: ProviderType;
      status: "HEALTHY" | "DEGRADED" | "OFFLINE";
      lastCheck: Date;
    }[]
  > {
    const results: Array<{
      providerId: string;
      name: string;
      type: ProviderType;
      status: "HEALTHY" | "DEGRADED" | "OFFLINE";
      lastCheck: Date;
    }> = [];

    for (const [providerId, provider] of this.providers) {
      const config = this.configs.get(providerId);
      if (!config || !config.enabled) continue;

      try {
        const status = await provider.getHealthStatus(config);
        results.push({
          providerId,
          name: config.name,
          type: config.type,
          status,
          lastCheck: new Date(),
        });
      } catch (error) {
        results.push({
          providerId,
          name: config.name,
          type: config.type,
          status: "OFFLINE",
          lastCheck: new Date(),
        });
      }
    }

    return results;
  }
}

// Export singleton instance
export const providerRegistry = new ProviderRegistryService();
export default ProviderRegistryService;
