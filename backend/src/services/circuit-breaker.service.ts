/**
 * Circuit breaker pattern for provider resilience
 * Prevents cascading failures when providers are down
 */

type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

interface CircuitBreakerConfig {
  failureThreshold?: number; // Number of failures before opening circuit
  successThreshold?: number; // Number of successes before closing circuit
  timeout?: number; // Time (ms) before attempting to recover
  monitorInterval?: number; // Interval to check health
}

interface CircuitBreakerMetrics {
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastFailureTime?: Date;
  lastSuccessTime?: Date;
  totalRequests: number;
  failureRate: number;
}

export class CircuitBreaker {
  private state: CircuitState = "CLOSED";
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime?: Date;
  private lastSuccessTime?: Date;
  private totalRequests = 0;
  private readonly providerId: string;

  // Configuration
  private readonly failureThreshold: number;
  private readonly successThreshold: number;
  private readonly timeout: number;
  private readonly monitorInterval: number;

  // Callbacks
  private onStateChange?: (
    oldState: CircuitState,
    newState: CircuitState,
  ) => void;

  constructor(providerId: string, config: CircuitBreakerConfig = {}) {
    this.providerId = providerId;
    this.failureThreshold = config.failureThreshold || 5;
    this.successThreshold = config.successThreshold || 3;
    this.timeout = config.timeout || 60000; // 1 minute default
    this.monitorInterval = config.monitorInterval || 10000; // 10 seconds default
  }

  /**
   * Record successful request
   */
  recordSuccess(): void {
    this.totalRequests++;
    this.successCount++;
    this.lastSuccessTime = new Date();

    // Reset failure count on success in HALF_OPEN state
    if (this.state === "HALF_OPEN") {
      this.failureCount = 0;

      if (this.successCount >= this.successThreshold) {
        this.setState("CLOSED");
      }
    }
  }

  /**
   * Record failed request
   */
  recordFailure(): void {
    this.totalRequests++;
    this.failureCount++;
    this.lastFailureTime = new Date();
    this.successCount = 0; // Reset success count

    if (this.state === "CLOSED" && this.failureCount >= this.failureThreshold) {
      this.setState("OPEN");
    }

    if (this.state === "HALF_OPEN") {
      this.setState("OPEN"); // Fail fast
    }
  }

  /**
   * Check if circuit is open
   * Moves to HALF_OPEN if timeout has passed
   */
  canRequest(): boolean {
    if (this.state === "CLOSED") {
      return true;
    }

    if (this.state === "OPEN") {
      // Check if timeout has passed
      const timeSinceFailure =
        Date.now() - (this.lastFailureTime?.getTime() || 0);
      if (timeSinceFailure > this.timeout) {
        this.setState("HALF_OPEN");
        return true;
      }
      return false;
    }

    if (this.state === "HALF_OPEN") {
      return true;
    }

    return false;
  }

  /**
   * Get circuit breaker state and metrics
   */
  getMetrics(): CircuitBreakerMetrics {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
      totalRequests: this.totalRequests,
      failureRate:
        this.totalRequests > 0
          ? (this.failureCount / this.totalRequests) * 100
          : 0,
    };
  }

  /**
   * Reset circuit breaker
   */
  reset(): void {
    this.setState("CLOSED");
    this.failureCount = 0;
    this.successCount = 0;
    this.totalRequests = 0;
  }

  /**
   * Register callback for state changes
   */
  onStateChangeListener(
    callback: (oldState: CircuitState, newState: CircuitState) => void,
  ): void {
    this.onStateChange = callback;
  }

  /**
   * Change state and trigger callback
   */
  private setState(newState: CircuitState): void {
    if (this.state !== newState) {
      const oldState = this.state;
      this.state = newState;
      this.onStateChange?.(oldState, newState);
    }
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    return this.state;
  }
}

/**
 * Circuit breaker manager for multiple providers
 */
export class CircuitBreakerManager {
  private breakers: Map<string, CircuitBreaker> = new Map();

  /**
   * Get or create circuit breaker for provider
   */
  getBreaker(
    providerId: string,
    config?: CircuitBreakerConfig,
  ): CircuitBreaker {
    if (!this.breakers.has(providerId)) {
      const breaker = new CircuitBreaker(providerId, config);
      breaker.onStateChangeListener((oldState, newState) => {
        console.warn(
          `[CircuitBreaker] Provider ${providerId}: ${oldState} → ${newState}`,
        );
      });
      this.breakers.set(providerId, breaker);
    }
    return this.breakers.get(providerId)!;
  }

  /**
   * Check if request to provider can proceed
   */
  canRequest(providerId: string): boolean {
    const breaker = this.getBreaker(providerId);
    return breaker.canRequest();
  }

  /**
   * Record successful request
   */
  recordSuccess(providerId: string): void {
    this.getBreaker(providerId).recordSuccess();
  }

  /**
   * Record failed request
   */
  recordFailure(providerId: string): void {
    this.getBreaker(providerId).recordFailure();
  }

  /**
   * Get all breaker metrics
   */
  getAllMetrics(): Record<string, CircuitBreakerMetrics> {
    const metrics: Record<string, CircuitBreakerMetrics> = {};
    this.breakers.forEach((breaker, providerId) => {
      metrics[providerId] = breaker.getMetrics();
    });
    return metrics;
  }

  /**
   * Reset specific breaker
   */
  resetBreaker(providerId: string): void {
    this.getBreaker(providerId).reset();
  }

  /**
   * Reset all breakers
   */
  resetAll(): void {
    this.breakers.forEach((breaker) => breaker.reset());
  }

  /**
   * Get count of open circuits
   */
  getOpenCircuitCount(): number {
    let count = 0;
    this.breakers.forEach((breaker) => {
      if (breaker.getState() === "OPEN") {
        count++;
      }
    });
    return count;
  }
}

// Export singleton instance
export const circuitBreakerManager = new CircuitBreakerManager();
