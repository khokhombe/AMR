import { z } from "zod";

// Auth validators
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  role: z.enum(["ADMIN", "FINANCE", "VIEWER", "AUDITOR"]).optional(),
});

// Batch validators
export const createBatchSchema = z.object({
  name: z.string().min(1, "Batch name is required"),
  description: z.string().optional(),
});

// Payment validators
export const phoneNumberSchema = z
  .string()
  .regex(
    /^265\d{9}$|^\d{10}$/,
    "Invalid Malawi phone number (format: 265xxxxxxxxx or 0xxxxxxxxx)",
  );

export const amountSchema = z
  .number()
  .positive("Amount must be positive")
  .max(999999.99, "Amount exceeds maximum allowed");

export const batchItemSchema = z.object({
  phoneNumber: phoneNumberSchema,
  amount: amountSchema,
  reference: z.string().min(1, "Reference is required"),
});

// User validators
export const createUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["ADMIN", "FINANCE", "VIEWER"]).default("VIEWER"),
});

export const updateRoleSchema = z.object({
  role: z.enum(["ADMIN", "FINANCE", "VIEWER"]),
});

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

// Generic validators
export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type BatchItemInput = z.infer<typeof batchItemSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
