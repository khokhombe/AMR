import React from "react";
import Layout from "../components/Layout";
import SMSLogsViewer from "../components/SMSLogsViewer";

export const SMSLogsPage: React.FC = () => {
  return (
    <Layout>
      <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              SMS Management
            </h1>
            <p className="text-gray-600">
              View and manage all incoming and outgoing SMS messages. Monitor
              delivery status, parse payment confirmations, and track message
              history.
            </p>
          </div>

          {/* SMS Logs Viewer */}
          <SMSLogsViewer autoRefresh={true} refreshInterval={5000} />
        </div>
      </div>
    </Layout>
  );
};

export default SMSLogsPage;
