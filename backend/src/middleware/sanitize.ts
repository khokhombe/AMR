import { Request, Response, NextFunction } from "express";
import DOMPurify from "isomorphic-dompurify";

/**
 * Sanitize user inputs to prevent XSS attacks
 * Removes dangerous HTML and JavaScript from string values
 */
export const sanitizeInput = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const sanitizeValue = (value: any): any => {
    if (typeof value === "string") {
      // Remove potentially dangerous characters
      return DOMPurify.sanitize(value, { ALLOWED_TAGS: [] });
    }
    if (Array.isArray(value)) {
      return value.map(sanitizeValue);
    }
    if (value !== null && typeof value === "object") {
      return Object.keys(value).reduce(
        (acc, key) => {
          acc[key] = sanitizeValue(value[key]);
          return acc;
        },
        {} as Record<string, any>,
      );
    }
    return value;
  };

  // Sanitize request body
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }

  // Sanitize query parameters
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeValue(req.query);
  }

  // Sanitize URL parameters
  if (req.params && typeof req.params === "object") {
    req.params = sanitizeValue(req.params);
  }

  next();
};
