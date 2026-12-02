import React, { useState } from "react";
import { Plus } from "lucide-react";
import { apiClient } from "@/services/api-client";

interface BatchFormProps {
  onBatchCreated: (batch: any) => void;
  isLoading?: boolean;
}

export const BatchForm: React.FC<BatchFormProps> = ({
  onBatchCreated,
  isLoading = false,
}) => {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Batch name is required");
      return;
    }

    setSubmitting(true);
    try {
      const batch = await apiClient.post("/batches", {
        name,
        description,
      });
      setName("");
      setDescription("");
      onBatchCreated(batch);
    } catch (err: any) {
      setError(err.message || "Failed to create batch");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-lg shadow p-6 mb-6"
    >
      <h2 className="text-xl font-semibold mb-4">Create New Batch</h2>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Batch Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., January 2026 Payments"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={submitting || isLoading}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description (Optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., Salary payments for January"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={submitting || isLoading}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting || isLoading}
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        <Plus size={20} />
        Create Batch
      </button>
    </form>
  );
};
