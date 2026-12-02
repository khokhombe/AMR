import { useState, useEffect } from "react";
import {
  Calendar,
  Plus,
  Edit2,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Clock,
  RefreshCw,
  AlertCircle,
  Loader,
} from "lucide-react";
import { apiClient } from "@/services/api-client";

interface Schedule {
  id: string;
  name: string;
  frequency: "hourly" | "daily" | "weekly" | "monthly";
  time: string;
  csvTemplateId: string;
  importUrl: string;
  isActive: boolean;
  lastRun?: string;
  nextRun?: string;
  createdAt: string;
}

export default function ScheduleManagerPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    frequency: "hourly" | "daily" | "weekly" | "monthly";
    time: string;
    csvTemplateId: string;
    importUrl: string;
  }>({
    name: "",
    frequency: "daily",
    time: "09:00",
    csvTemplateId: "",
    importUrl: "",
  });

  useEffect(() => {
    fetchSchedules();
  }, []);

  const fetchSchedules = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiClient.get("/schedules");
      const data = response.data;
      setSchedules(data.schedules || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingId) {
        await apiClient.patch(`/schedules/${editingId}`, formData);
      } else {
        await apiClient.post("/schedules", formData);
      }

      await fetchSchedules();
      resetForm();
      setShowModal(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this schedule?")) return;

    try {
      await apiClient.delete(`/schedules/${id}`);
      await fetchSchedules();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleToggleActive = async (id: string, isActive: boolean) => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/schedules/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !isActive }),
      });

      if (!response.ok) {
        throw new Error("Failed to update schedule");
      }

      await fetchSchedules();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleEdit = (schedule: Schedule) => {
    setFormData({
      name: schedule.name,
      frequency: schedule.frequency,
      time: schedule.time,
      csvTemplateId: schedule.csvTemplateId,
      importUrl: schedule.importUrl,
    });
    setEditingId(schedule.id);
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      frequency: "daily",
      time: "09:00",
      csvTemplateId: "",
      importUrl: "",
    });
    setEditingId(null);
  };

  const getFrequencyLabel = (freq: string) => {
    switch (freq) {
      case "hourly":
        return "Every Hour";
      case "daily":
        return "Every Day";
      case "weekly":
        return "Every Week";
      case "monthly":
        return "Every Month";
      default:
        return freq;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-50 to-purple-50/50 border-b border-purple-100 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-black text-gray-900 drop-shadow-sm">
                Batch Schedule
              </h1>
              <p className="mt-2 text-gray-600 font-medium">
                Automate CSV imports with scheduled batch processing
              </p>
            </div>
            <button
              onClick={() => {
                resetForm();
                setShowModal(true);
              }}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-xl transition-all shadow-md hover:shadow-lg font-semibold"
            >
              <Plus className="w-5 h-5" />
              New Schedule
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900 text-sm">Error</h3>
              <p className="text-red-700 text-sm mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {schedules.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-2xl bg-white shadow-sm">
            <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No Schedules Yet
            </h3>
            <p className="text-gray-600 mb-6">
              Create your first scheduled batch import to automate CSV
              processing
            </p>
            <button
              onClick={() => {
                resetForm();
                setShowModal(true);
              }}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-xl transition-all shadow-md hover:shadow-lg font-semibold"
            >
              <Plus className="w-5 h-5" />
              Create Schedule
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {schedules.map((schedule) => (
              <div
                key={schedule.id}
                className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {schedule.name}
                      </h3>
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                          schedule.isActive
                            ? "bg-gradient-to-r from-green-100 to-green-50 text-green-700 border-green-200"
                            : "bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border-gray-200"
                        }`}
                      >
                        {schedule.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <p className="text-gray-600 text-sm mt-1">
                      {schedule.importUrl}
                    </p>
                  </div>

                  {/* Toggle Button */}
                  <button
                    onClick={() =>
                      handleToggleActive(schedule.id, schedule.isActive)
                    }
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors ml-2"
                  >
                    {schedule.isActive ? (
                      <ToggleRight className="w-6 h-6 text-green-600" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-gray-400" />
                    )}
                  </button>
                </div>

                {/* Schedule Details */}
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-gray-600 text-xs uppercase tracking-wide">
                      Frequency
                    </p>
                    <p className="text-gray-900 font-medium mt-1">
                      {getFrequencyLabel(schedule.frequency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 text-xs uppercase tracking-wide">
                      Time
                    </p>
                    <p className="text-gray-900 font-medium mt-1 flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {schedule.time}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 text-xs uppercase tracking-wide">
                      Last Run
                    </p>
                    <p className="text-gray-900 font-medium mt-1">
                      {schedule.lastRun
                        ? new Date(schedule.lastRun).toLocaleDateString()
                        : "Never"}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 text-xs uppercase tracking-wide">
                      Next Run
                    </p>
                    <p className="text-gray-900 font-medium mt-1">
                      {schedule.nextRun
                        ? new Date(schedule.nextRun).toLocaleDateString()
                        : "Pending"}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex gap-2 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => handleEdit(schedule)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(schedule.id)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingId ? "Edit Schedule" : "New Schedule"}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Schedule Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g., Daily Bulk Payments"
                  className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {/* Frequency */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Frequency
                </label>
                <select
                  value={formData.frequency}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      frequency: e.target.value as any,
                    })
                  }
                  className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="hourly">Every Hour</option>
                  <option value="daily">Every Day</option>
                  <option value="weekly">Every Week</option>
                  <option value="monthly">Every Month</option>
                </select>
              </div>

              {/* Time */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Time
                </label>
                <input
                  type="time"
                  value={formData.time}
                  onChange={(e) =>
                    setFormData({ ...formData, time: e.target.value })
                  }
                  className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {/* CSV Template */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  CSV Template
                </label>
                <select
                  value={formData.csvTemplateId}
                  onChange={(e) =>
                    setFormData({ ...formData, csvTemplateId: e.target.value })
                  }
                  className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                >
                  <option value="">Select a template</option>
                  <option value="standard">Standard Format</option>
                  <option value="bulk">Bulk Payments</option>
                  <option value="custom">Custom Format</option>
                </select>
              </div>

              {/* Import URL */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Import URL
                </label>
                <input
                  type="url"
                  value={formData.importUrl}
                  onChange={(e) =>
                    setFormData({ ...formData, importUrl: e.target.value })
                  }
                  placeholder="https://example.com/payments.csv"
                  className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium"
                >
                  {editingId ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
