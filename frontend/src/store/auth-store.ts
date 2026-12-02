import { create } from "zustand";
import { User } from "@/types/index";
import { apiClient, AUTH_EXPIRED_EVENT } from "@/services/api-client";

interface AuthStore {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  register: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithBiometric: (token: string, user: User) => void;
  logout: () => void;
  getProfile: () => Promise<void>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: localStorage.getItem("token"),
  isLoading: false,
  error: null,

  register: async (email, password, firstName, lastName) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.register(
        email,
        password,
        firstName,
        lastName,
      );
      apiClient.setAuthToken(response.token);
      set({
        user: response.user,
        token: response.token,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Registration failed",
        isLoading: false,
      });
      throw error;
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.login(email, password);
      apiClient.setAuthToken(response.token);
      set({
        user: response.user,
        token: response.token,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Login failed",
        isLoading: false,
      });
      throw error;
    }
  },

  logout: () => {
    apiClient.clearAuthToken();
    set({
      user: null,
      token: null,
      error: null,
    });
  },

  loginWithBiometric: (token, user) => {
    apiClient.setAuthToken(token);
    set({
      user,
      token,
      isLoading: false,
      error: null,
    });
  },

  getProfile: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.getProfile();
      set({
        user: response.user,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Failed to fetch profile",
        isLoading: false,
      });
    }
  },

  changePassword: async (oldPassword, newPassword) => {
    set({ isLoading: true, error: null });
    try {
      await apiClient.changePassword({
        currentPassword: oldPassword,
        newPassword,
      });
      set({ isLoading: false });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || "Failed to change password",
        isLoading: false,
      });
      throw error;
    }
  },

  clearError: () => set({ error: null }),
}));

window.addEventListener(AUTH_EXPIRED_EVENT, () => {
  useAuthStore.setState({
    user: null,
    token: null,
    isLoading: false,
    error: null,
  });
});
