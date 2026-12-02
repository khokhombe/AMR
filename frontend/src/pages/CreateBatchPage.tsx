import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { useBatchStore } from "@/store/batch-store";
import { PageHeader } from "@/components/PageShell";
import { validateForm, getFieldError, hasErrors } from "@/utils/validation";

interface FormData {
  name: string;
  description: string;
}

export default function CreateBatchPage() {
  const navigate = useNavigate();
  const { createBatch, isLoading, error, clearError } = useBatchStore();

  const [formData, setFormData] = useState<FormData>({
    name: "",
    description: "",
  });

  const [errors, setErrors] = useState<
    Array<{ field: string; message: string }>
  >([]);
  const [touched, setTouched] = useState<Set<string>>(new Set());

  const validationRules = {
    name: ["required", "minLength:3", "maxLength:100"],
    description: ["maxLength:500"],
  };

  useEffect(() => {
    clearError();
  }, [clearError]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Validate field on change if touched
    if (touched.has(name)) {
      const fieldRules = validationRules[name as keyof typeof validationRules];
      if (fieldRules) {
        const fieldErrors = validateForm(
          { [name]: value },
          { [name]: fieldRules },
        );
        setErrors(fieldErrors.filter((err) => err.field === name));
      }
    }
  };

  const handleBlur = (
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name } = e.target;
    setTouched((prev) => new Set(prev).add(name));

    // Validate field on blur
    const fieldRules = validationRules[name as keyof typeof validationRules];
    if (fieldRules) {
      const fieldErrors = validateForm(
        { [name]: formData[name as keyof FormData] },
        { [name]: fieldRules },
      );
      setErrors((prev) => [
        ...prev.filter((err) => err.field !== name),
        ...fieldErrors,
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Mark all fields as touched
    setTouched(new Set(["name", "description"]));

    // Validate entire form
    const validationErrors = validateForm(formData, validationRules);
    setErrors(validationErrors);

    if (validationErrors.length > 0) {
      return;
    }

    try {
      const batch = await createBatch(formData.name, formData.description);
      navigate(`/batches/${batch.id}`);
    } catch (error) {
      // Error is handled in store and shown via Toast
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create batch"
        description="Set up a new payment batch, add context, and move to upload.
"
        eyebrow="Workflow"
      />

      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 shadow-sm">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">{error}</p>
            </div>
            <button
              onClick={clearError}
              className="font-bold text-red-600 transition hover:text-red-800"
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}

        {hasErrors(errors) && touched.size > 0 && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
            <h3 className="mb-2 text-sm font-semibold text-amber-900">
              Please fix the following errors:
            </h3>
            <ul className="list-inside list-disc space-y-1">
              {errors.map((err, idx) => (
                <li key={idx} className="text-sm text-amber-800">
                  {err.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="name"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Batch name <span className="text-red-600">*</span>
            </label>
            <input
              id="name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="e.g., January 2026 Payments"
              aria-invalid={Boolean(getFieldError(errors, "name"))}
              aria-describedby="name-help name-error"
              className={`w-full rounded-xl border px-4 py-2.5 transition focus:outline-none focus:ring-2 ${
                getFieldError(errors, "name")
                  ? "border-red-400 bg-red-50 focus:ring-red-500"
                  : "border-slate-300 bg-slate-50 focus:ring-primary-500"
              }`}
            />
            <p id="name-help" className="mt-1 text-sm text-slate-500">
              A unique name to identify this batch (3-100 characters)
            </p>
            {getFieldError(errors, "name") && (
              <p
                id="name-error"
                className="mt-2 text-sm font-medium text-red-600"
              >
                {getFieldError(errors, "name")}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="description"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Description
            </label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="Optional: Add notes about this batch (e.g., purpose, intended recipients, special handling notes)"
              rows={4}
              aria-invalid={Boolean(getFieldError(errors, "description"))}
              className={`w-full rounded-xl border px-4 py-2.5 transition focus:outline-none focus:ring-2 ${
                getFieldError(errors, "description")
                  ? "border-red-400 bg-red-50 focus:ring-red-500"
                  : "border-slate-300 bg-slate-50 focus:ring-primary-500"
              }`}
            />
            <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm text-slate-600">
                Add context for your team (up to 500 characters)
              </p>
              <span className="text-xs text-slate-400">
                {formData.description.length}/500
              </span>
            </div>
            {getFieldError(errors, "description") && (
              <p className="mt-2 text-sm font-medium text-red-600">
                {getFieldError(errors, "description")}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-blue-50/60 p-4">
            <h4 className="mb-2 text-sm font-semibold text-blue-900">
              What happens next?
            </h4>
            <p className="text-sm text-blue-700">
              After creating this batch, you can upload a CSV with payment
              details, validate the data, and process payments.
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <button
              type="submit"
              disabled={isLoading || hasErrors(errors)}
              className={`flex-1 rounded-xl px-6 py-3 font-semibold text-white shadow-sm transition ${
                isLoading || hasErrors(errors)
                  ? "cursor-not-allowed bg-slate-400"
                  : "bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 hover:shadow-md"
              }`}
            >
              {isLoading ? "Creating batch..." : "Create batch"}
            </button>
            <button
              type="button"
              onClick={() => navigate("/batches")}
              className="rounded-xl border border-slate-300 bg-slate-100 px-6 py-3 font-semibold text-slate-700 transition hover:bg-slate-200"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
