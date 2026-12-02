export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-primary-100">
      <div className="container mx-auto px-4 py-12">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-primary-900 mb-4">
            Mobile Money Reconciliation
          </h1>
          <p className="text-xl text-primary-700">
            Bulk Payment Management for NGOs and Businesses in Malawi
          </p>
          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-semibold mb-2">Batches</h2>
              <p className="text-gray-600">
                Manage payment batches and uploads
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-semibold mb-2">Reconciliation</h2>
              <p className="text-gray-600">Match and verify payments</p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-semibold mb-2">Reports</h2>
              <p className="text-gray-600">Generate Excel and PDF reports</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
