import { Request, Response, NextFunction } from "express";
import { APIError } from "@/utils/error-handler";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational: boolean = true,
  ) {
    super(message);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ProviderError extends AppError {
  constructor(
    public statusCode: number = 500,
    public message: string = "Provider error",
    public code?: string,
  ) {
    super(statusCode, message);
    this.name = "ProviderError";
  }
}

export const errorHandler = (
  err: Error | AppError | APIError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof APIError) {
    const response: Record<string, any> = {
      status: "error",
      code: err.code,
      message: err.message,
      retryable: err.retryable,
    };
    if (err.details) {
      response.details = err.details;
    }
    res.status(err.statusCode).json(response);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: "error",
      message: err.message,
    });
    return;
  }

  // Unhandled errors
  console.error("Unhandled error:", err);
  res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
};

export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
