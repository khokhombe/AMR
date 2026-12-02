import { create } from "zustand";
import { Batch } from "@/types/index";
import { apiClient } from "@/services/api-client";

interface BatchStore {
  batches: Batch[];
  currentBatch: Batch | null;
  isLoading: boolean;
  error: string | null;
  total: number;
  page: number;
  pages: number;

  // Actions
  listBatches: (
    status?: string,
    page?: number,
    limit?: number,
  ) => Promise<void>;
  getBatch: (id: string) => Promise<void>;
  createBatch: (name: string, description?: string) => Promise<Batch>;
  uploadFile: (batchId: string, file: File) => Promise<void>;
  deleteBatch: (id: string) => Promise<void>;
  clearError: () => void;
  setBatch: (batch: Batch | null) => void;
}

export const useBatchStore = create<BatchStore>((set) => ({
  batches: [],
  currentBatch: null,
  isLoading: false,
  error: null,
  total: 0,
  page: 1,
  pages: 1,

  listBatches: async (status?: string, page = 1, limit = 20) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.listBatches(status, page, limit);
      set({
        batches: response.batches,
        total: response.total,
        page: response.page,
        pages: response.pages,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Failed to load batches",
        isLoading: false,
      });
    }
  },

  getBatch: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.getBatch(id);
      set({
        currentBatch: response.batch,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Failed to load batch",
        isLoading: false,
      });
    }
  },

  createBatch: async (name: string, description?: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.createBatch(name, description);
      const newBatch = response.batch;
      set((state) => ({
        batches: [newBatch, ...state.batches],
        isLoading: false,
      }));
      return newBatch;
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Failed to create batch",
        isLoading: false,
      });
      throw error;
    }
  },

  uploadFile: async (batchId: string, file: File) => {
    set({ isLoading: true, error: null });
    try {
      await apiClient.uploadBatchFile(batchId, file);
      // Refresh batch after upload
      await apiClient.getBatch(batchId);
      set({ isLoading: false });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Failed to upload file",
        isLoading: false,
      });
      throw error;
    }
  },

  deleteBatch: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await apiClient.deleteBatch(id);
      set((state) => ({
        batches: state.batches.filter((b) => b.id !== id),
        isLoading: false,
      }));
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Failed to delete batch",
        isLoading: false,
      });
      throw error;
    }
  },

  clearError: () => set({ error: null }),
  setBatch: (batch) => set({ currentBatch: batch }),
}));
