import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth-store";
import { useNotificationStore } from "@/store/notification-store";
import { setToastCallback } from "@/services/api-client";
import ProtectedRoute from "@/components/ProtectedRoute";
import Layout from "@/components/Layout";
import Toast from "@/components/Toast";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import Dashboard from "@/pages/Dashboard";
import BatchListPage from "@/pages/BatchListPage";
import CreateBatchPage from "@/pages/CreateBatchPage";
import BatchDetailPage from "@/pages/BatchDetailPage";
import PaymentListPage from "@/pages/PaymentListPage";
import PaymentDetailPage from "@/pages/PaymentDetailPage";
import ReconciliationPage from "@/pages/ReconciliationPage";
import ReportsPage from "@/pages/ReportsPage";
import AdminPage from "@/pages/AdminPage";
import AnalyticsDashboardPage from "@/pages/AnalyticsDashboardPage";
import AuditLogs from "@/pages/AuditLogs";
import SettingsPage from "@/pages/SettingsPage";
import PricingPage from "@/pages/PricingPage";
import BillingPage from "@/pages/BillingPage";
import TwoFactorSetup from "@/pages/TwoFactorSetup";
import CsvImporterPage from "@/pages/CsvImporterPage";
import ProvidersPage from "@/pages/ProvidersPage";
import ScheduleManagerPage from "@/pages/ScheduleManagerPage";
import WebhookManagerPage from "@/pages/WebhookManagerPage";

function App() {
  const { token } = useAuthStore();
  const { addToast } = useNotificationStore();

  // Initialize toast callback for API responses
  useEffect(() => {
    setToastCallback((message, type, duration) => {
      addToast(message, type, duration);
    });
  }, [addToast]);

  return (
    <>
      <Toast />
      <Routes>
        {/* Public Routes - No Layout */}
        <Route
          path="/login"
          element={token ? <Navigate to="/dashboard" replace /> : <LoginPage />}
        />
        <Route
          path="/register"
          element={
            token ? <Navigate to="/dashboard" replace /> : <RegisterPage />
          }
        />

        {/* Protected Routes - With Layout */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Layout>
                <Dashboard />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/batches"
          element={
            <ProtectedRoute>
              <Layout
                title="Batches"
                description="Create and manage payment batches"
              >
                <BatchListPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/batches/create"
          element={
            <ProtectedRoute>
              <Layout
                title="Create Batch"
                description="Create a new payment batch"
              >
                <CreateBatchPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/batches/:id"
          element={
            <ProtectedRoute>
              <Layout title="Batch Details">
                <BatchDetailPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/batches/:batchId/payments"
          element={
            <ProtectedRoute>
              <Layout title="Batch Payments">
                <PaymentListPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/payments"
          element={
            <ProtectedRoute>
              <Layout title="All Payments" description="View all payments">
                <PaymentListPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/payments/:paymentId"
          element={
            <ProtectedRoute>
              <PaymentDetailPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reconciliation"
          element={
            <ProtectedRoute>
              <Layout
                title="Reconciliation"
                description="Identify and resolve discrepancies"
              >
                <ReconciliationPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports"
          element={
            <ProtectedRoute>
              <Layout
                title="Reports"
                description="Generate and download reports"
              >
                <ReportsPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/users"
          element={
            <ProtectedRoute>
              <Layout
                title="User Management"
                description="Create and manage system users"
              >
                <AdminPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/csv-import"
          element={
            <ProtectedRoute>
              <Layout
                title="Import CSV"
                description="Upload and validate CSV files"
              >
                <CsvImporterPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/providers"
          element={
            <ProtectedRoute>
              <Layout
                title="Payment Providers"
                description="Manage payment providers"
              >
                <ProvidersPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/schedules"
          element={
            <ProtectedRoute>
              <Layout
                title="Batch Schedule"
                description="Automate CSV imports with scheduled batch processing"
              >
                <ScheduleManagerPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/webhooks"
          element={
            <ProtectedRoute>
              <Layout
                title="Webhooks"
                description="Receive real-time notifications for payment events"
              >
                <WebhookManagerPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/analytics"
          element={
            <ProtectedRoute>
              <Layout
                title="Analytics Dashboard"
                description="View system metrics and insights"
              >
                <AnalyticsDashboardPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/audit-logs"
          element={
            <ProtectedRoute>
              <Layout
                title="Audit Logs"
                description="View and filter system audit trail"
              >
                <AuditLogs />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Layout
                title="Settings"
                description="Manage your account settings"
              >
                <SettingsPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/pricing"
          element={
            <ProtectedRoute>
              <Layout title="Pricing" description="View subscription plans">
                <PricingPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/billing"
          element={
            <ProtectedRoute>
              <Layout
                title="Billing"
                description="Manage your subscription and invoices"
              >
                <BillingPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/security/2fa"
          element={
            <ProtectedRoute>
              <Layout
                title="Two-Factor Authentication"
                description="Secure your account"
              >
                <TwoFactorSetup />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Home & Fallback */}
        <Route
          path="/"
          element={
            token ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="*"
          element={<Navigate to={token ? "/dashboard" : "/login"} replace />}
        />
      </Routes>
    </>
  );
}

export default App;
