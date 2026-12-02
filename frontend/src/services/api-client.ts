import axios, { AxiosInstance, AxiosError } from "axios";
import { AuthResponse, User } from "@/types/index";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
export const AUTH_EXPIRED_EVENT = "amr:auth-expired";

// Toast callback type
type ToastCallback = (
  message: string,
  type: "success" | "error" | "warning" | "info",
  duration?: number,
) => void;
let toastCallback: ToastCallback | null = null;

/**
 * Register the toast callback for API feedback
 * Call this from your main app component with the notification store
 */
export const setToastCallback = (callback: ToastCallback) => {
  toastCallback = callback;
};

class ApiClient {
  private client: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      headers: {
        "Content-Type": "application/json",
      },
    });

    // Load token from localStorage
    this.token = localStorage.getItem("token");
    if (this.token) {
      this.setAuthToken(this.token);
    }

    // Add request interceptor to include token
    this.client.interceptors.request.use((config) => {
      if (this.token) {
        config.headers.Authorization = `Bearer ${this.token}`;
      }
      return config;
    });

    // Add response interceptor for error handling and toasts
    this.client.interceptors.response.use(
      (response) => {
        // Show success toast for mutations (POST, PUT, DELETE, PATCH)
        if (
          toastCallback &&
          ["POST", "PUT", "DELETE", "PATCH"].includes(
            response.config.method?.toUpperCase() || "",
          )
        ) {
          const message =
            response.data?.message ||
            `${response.config.method?.toUpperCase()} request successful`;
          toastCallback(message, "success", 3000);
        }
        return response;
      },
      (error: AxiosError) => {
        // Handle 401 auth errors
        if (error.response?.status === 401) {
          this.clearAuthToken();
          window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
          return Promise.reject(error);
        }

        // Show error toast for all errors
        if (toastCallback) {
          const errorMsg =
            (error.response?.data as any)?.message ||
            error.response?.statusText ||
            error.message ||
            "An error occurred";
          toastCallback(errorMsg, "error", 4000);
        }

        return Promise.reject(error);
      },
    );
  }

  setAuthToken(token: string) {
    this.token = token;
    localStorage.setItem("token", token);
    this.client.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  }

  clearAuthToken() {
    this.token = null;
    localStorage.removeItem("token");
    delete this.client.defaults.headers.common["Authorization"];
  }

  // Auth endpoints
  async register(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ): Promise<AuthResponse> {
    const response = await this.client.post("/auth/register", {
      email,
      password,
      firstName,
      lastName,
    });
    return response.data.data;
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const response = await this.client.post("/auth/login", {
      email,
      password,
    });
    return response.data.data;
  }

  async getProfile(): Promise<{ user: User }> {
    const response = await this.client.get("/auth/me");
    return response.data.data;
  }

  // Batch endpoints
  async createBatch(name: string, description?: string): Promise<any> {
    const response = await this.client.post("/batches", {
      name,
      description,
    });
    return response.data.data;
  }

  async uploadBatchFile(batchId: string, file: File): Promise<any> {
    const formData = new FormData();
    formData.append("file", file);

    const response = await this.client.post(
      `/batches/${batchId}/upload`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return response.data.data;
  }

  async listBatches(
    status?: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<any> {
    const response = await this.client.get("/batches", {
      params: { status, page, limit },
    });
    return response.data.data;
  }

  async getBatch(batchId: string): Promise<any> {
    const response = await this.client.get(`/batches/${batchId}`);
    return response.data.data;
  }

  async getBatchStats(batchId: string): Promise<any> {
    const response = await this.client.get(`/batches/${batchId}/stats`);
    return response.data.data;
  }

  async deleteBatch(batchId: string): Promise<void> {
    await this.client.delete(`/batches/${batchId}`);
  }

  // Payment endpoints
  async processBatch(batchId: string): Promise<any> {
    const response = await this.client.post(
      `/payments/process-batch/${batchId}`,
    );
    return response.data.data;
  }

  async getBatchPayments(batchId: string): Promise<any> {
    const response = await this.client.get(`/payments/batch/${batchId}`);
    return response.data.data;
  }

  async getBatchItems(batchId: string): Promise<any> {
    const response = await this.client.get(`/batches/${batchId}/items`);
    return response.data.data;
  }

  async confirmPayment(paymentId: string): Promise<any> {
    const response = await this.client.post(`/payments/${paymentId}/confirm`);
    return response.data.data;
  }

  async getPayment(paymentId: string): Promise<any> {
    const response = await this.client.get(`/payments/${paymentId}`);
    return response.data.data;
  }

  async retrySMS(paymentId: string): Promise<any> {
    const response = await this.client.post(`/payments/${paymentId}/retry-sms`);
    return response.data.data;
  }

  // Reconciliation endpoints
  async reconcileBatch(batchId: string): Promise<any> {
    const response = await this.client.post(
      `/reconciliation/reconcile-batch/${batchId}`,
    );
    return response.data.data;
  }

  async getReconciliationDetails(batchId: string): Promise<any> {
    const response = await this.client.get(`/reconciliation/batch/${batchId}`);
    return response.data.data;
  }

  async getUnresolvedDiscrepancies(): Promise<any> {
    const response = await this.client.get("/reconciliation/discrepancies");
    return response.data.data;
  }

  async resolveDiscrepancy(discrepancyId: string, notes: string): Promise<any> {
    const response = await this.client.post(
      `/reconciliation/${discrepancyId}/resolve`,
      { notes },
    );
    return response.data.data;
  }

  // Report endpoints
  async generateExcelReport(batchId: string): Promise<any> {
    const response = await this.client.post(`/reports/excel/${batchId}`);
    return response.data.data;
  }

  async generatePdfReport(batchId: string): Promise<any> {
    const response = await this.client.post(`/reports/pdf/${batchId}`);
    return response.data.data;
  }

  async getReport(batchId: string): Promise<any> {
    const response = await this.client.get(`/reports/${batchId}`);
    return response.data.data;
  }

  async downloadReport(batchId: string, type: "excel" | "pdf"): Promise<Blob> {
    const response = await this.client.get(
      `/reports/${batchId}/download/${type}`,
      {
        responseType: "blob",
      },
    );
    return response.data;
  }

  // User endpoints (Admin)
  async listUsers(): Promise<any> {
    const response = await this.client.get("/users");
    return response.data.data;
  }

  async createUser(
    firstName: string,
    lastName: string,
    email: string,
    password: string,
    role: "ADMIN" | "FINANCE" | "VIEWER",
  ): Promise<any> {
    const response = await this.client.post("/users", {
      firstName,
      lastName,
      email,
      password,
      role,
    });
    return response.data.data;
  }

  async updateUserRole(
    userId: string,
    role: "ADMIN" | "FINANCE" | "VIEWER",
  ): Promise<any> {
    const response = await this.client.patch(`/users/${userId}`, { role });
    return response.data.data;
  }

  async deleteUser(userId: string): Promise<void> {
    await this.client.delete(`/users/${userId}`);
  }

  // Analytics endpoints
  async getAnalyticsOverview(): Promise<any> {
    const response = await this.client.get("/analytics/overview");
    return response.data.data;
  }

  async getBatchMetrics(): Promise<any> {
    const response = await this.client.get("/analytics/batch-metrics");
    return response.data.data;
  }

  async getPaymentDistribution(): Promise<any> {
    const response = await this.client.get("/analytics/payment-distribution");
    return response.data.data;
  }

  async getReconciliationMetrics(): Promise<any> {
    const response = await this.client.get("/analytics/reconciliation-metrics");
    return response.data.data;
  }

  async getRecentActivity(limit: number = 20): Promise<any> {
    const response = await this.client.get("/analytics/recent-activity", {
      params: { limit },
    });
    return response.data.data;
  }

  async getErrorRate(): Promise<any> {
    const response = await this.client.get("/analytics/error-rate");
    return response.data.data;
  }

  async getTopUsers(): Promise<any> {
    const response = await this.client.get("/analytics/top-users");
    return response.data.data;
  }

  async getAdminDashboard(): Promise<any> {
    const response = await this.client.get("/analytics/dashboard");
    return response.data.data;
  }

  // Audit endpoints
  async getAuditLogs(limit: number = 50, offset: number = 0): Promise<any> {
    const response = await this.client.get("/audit/", {
      params: { take: limit, skip: offset },
    });
    return response.data.data;
  }

  async getUserAuditLogs(userId: string): Promise<any> {
    const response = await this.client.get(`/audit/user/${userId}`);
    return response.data.data;
  }

  async getResourceAuditLogs(resourceId: string): Promise<any> {
    const response = await this.client.get(`/audit/resource/${resourceId}`);
    return response.data.data;
  }

  async getActionAuditLogs(action: string): Promise<any> {
    const response = await this.client.get(`/audit/action/${action}`);
    return response.data.data;
  }

  async getSensitiveAuditLogs(): Promise<any> {
    const response = await this.client.get("/audit/sensitive");
    return response.data.data;
  }

  async getAuditLogsByDateRange(
    startDate: string,
    endDate: string,
  ): Promise<any> {
    const response = await this.client.get("/audit/date-range", {
      params: { startDate, endDate },
    });
    return response.data.data;
  }

  // Settings endpoints
  async updateProfile(data: {
    firstName: string;
    lastName: string;
  }): Promise<any> {
    const response = await this.client.put("/auth/profile", data);
    return response.data.data;
  }

  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
  }): Promise<any> {
    const response = await this.client.post("/auth/change-password", data);
    return response.data.data;
  }

  // Subscription endpoints
  async getSubscriptionPlans(): Promise<any> {
    const response = await this.client.get("/subscriptions/plans");
    return response.data.data;
  }

  async getCurrentSubscription(): Promise<any> {
    const response = await this.client.get("/subscriptions/current");
    return response.data.data;
  }

  async upgradeSubscription(planName: string): Promise<any> {
    const response = await this.client.post("/subscriptions/upgrade", {
      newPlan: planName,
    });
    return response.data.data;
  }

  async createCheckoutSession(planName: string): Promise<any> {
    const response = await this.client.post("/subscriptions/checkout", {
      plan: planName,
    });
    return response.data.data;
  }

  async cancelSubscription(): Promise<any> {
    const response = await this.client.post("/subscriptions/cancel", {});
    return response.data.data;
  }

  // Subscription usage
  async getSubscriptionUsage(months: number = 12): Promise<any> {
    const response = await this.client.get("/subscriptions/usage", {
      params: { months },
    });
    return response.data.data;
  }

  // Billing endpoints
  async getBillingInvoices(): Promise<any> {
    const response = await this.client.get("/billing/invoices");
    return response.data.data;
  }

  async getCurrentBilling(): Promise<any> {
    const response = await this.client.get("/billing/current");
    return response.data.data;
  }

  // Two Factor endpoints
  async getTwoFactorStatus(): Promise<any> {
    const response = await this.client.get("/auth/2fa/status");
    return response.data.data;
  }

  async getLoginHistory(): Promise<any> {
    const response = await this.client.get("/auth/login-history");
    return response.data.data;
  }

  async setupTwoFactor(method: string): Promise<any> {
    const response = await this.client.post("/auth/2fa/setup", { method });
    return response.data.data;
  }

  async verifyTwoFactor(otp: string): Promise<any> {
    const response = await this.client.post("/auth/2fa/verify", { otp });
    return response.data.data;
  }

  // ==================== PHASE 3: PRODUCTION SERVICES ====================

  // Fraud Detection endpoints
  async checkPaymentFraud(data: {
    amount: number;
    phone: string;
    provider: string;
  }): Promise<any> {
    const response = await this.client.post("/payments/check-fraud", data);
    return response.data.data;
  }

  // Circuit Breaker endpoints
  async getCircuitBreakerStatus(providerId: string): Promise<any> {
    const response = await this.client.get(
      `/admin/providers/${providerId}/circuit-breaker`,
    );
    return response.data.data;
  }

  async resetCircuitBreaker(providerId: string): Promise<any> {
    const response = await this.client.post(
      `/admin/providers/${providerId}/circuit-breaker/reset`,
    );
    return response.data.data;
  }

  // Audit Log endpoints (enhanced)
  async getAdminAuditLogs(params?: {
    type?: string;
    resource?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<any> {
    const response = await this.client.get("/admin/audit-logs", {
      params,
    });
    return response.data.data;
  }

  // Provider endpoints
  async getAllProviders(): Promise<any> {
    const response = await this.client.get("/admin/providers");
    return response.data.data;
  }

  async getProviderDetails(providerId: string): Promise<any> {
    const response = await this.client.get(`/admin/providers/${providerId}`);
    return response.data.data;
  }

  async checkProviderHealth(providerId: string): Promise<any> {
    const response = await this.client.post(
      `/admin/providers/${providerId}/health-check`,
    );
    return response.data.data;
  }

  // Payment validation endpoints
  async validatePayment(data: {
    amount: number;
    phone: string;
    provider: string;
  }): Promise<any> {
    const response = await this.client.post("/payments/validate", data);
    return response.data.data;
  }

  // Reconciliation endpoints (enhanced)
  async getReconciliationQueue(status?: string): Promise<any> {
    const response = await this.client.get("/reconciliation/queue", {
      params: { status },
    });
    return response.data.data;
  }

  async getReconciliationStats(): Promise<any> {
    const response = await this.client.get("/reconciliation/stats");
    return response.data.data;
  }

  async manualReconcile(paymentIds: string[]): Promise<any> {
    const response = await this.client.post("/reconciliation/manual", {
      paymentIds,
    });
    return response.data.data;
  }

  async importStatement(file: File): Promise<any> {
    const formData = new FormData();
    formData.append("file", file);

    const response = await this.client.post(
      "/reconciliation/import-statement",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data.data;
  }

  async manualMatchStatement(
    statementId: string,
    paymentId: string,
  ): Promise<any> {
    const response = await this.client.post(
      `/reconciliation/match/${statementId}`,
      { paymentId },
    );
    return response.data.data;
  }

  // Analytics endpoints (enhanced for Phase 3)
  async getPaymentMetrics(): Promise<any> {
    const response = await this.client.get("/analytics/payment-metrics");
    return response.data.data;
  }

  async getFraudMetrics(): Promise<any> {
    const response = await this.client.get("/analytics/fraud-metrics");
    return response.data.data;
  }

  async getProviderMetrics(): Promise<any> {
    const response = await this.client.get("/analytics/provider-metrics");
    return response.data.data;
  }

  // Generic HTTP methods for custom endpoints
  async get<T = any>(url: string, config?: any): Promise<T> {
    return this.client.get(url, config);
  }

  async post<T = any>(url: string, data?: any, config?: any): Promise<T> {
    return this.client.post(url, data, config);
  }

  async patch<T = any>(url: string, data?: any, config?: any): Promise<T> {
    return this.client.patch(url, data, config);
  }

  async delete<T = any>(url: string, config?: any): Promise<T> {
    return this.client.delete(url, config);
  }
}

export const apiClient = new ApiClient();
