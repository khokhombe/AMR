import { Request, Response, NextFunction } from "express";

/**
 * Custom security headers middleware
 * Adds additional security headers beyond Helmet
 */
export const securityHeaders = (
  _req: Request,
  res: Response,
  next: NextFunction,
): void => {
  // Prevent MIME type sniffing
  res.setHeader("X-Content-Type-Options", "nosniff");

  // Enable XSS protection for older browsers
  res.setHeader("X-XSS-Protection", "1; mode=block");

  // Prevent clickjacking
  res.setHeader("X-Frame-Options", "DENY");

  // Control referrer information
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  // Permissions policy (formerly Feature-Policy)
  res.setHeader(
    "Permissions-Policy",
    "geolocation=(), microphone=(), camera=(), payment=(), usb=()",
  );

  // Prevent browsers from prefetching DNS
  res.setHeader("X-DNS-Prefetch-Control", "off");

  // Disable browser caching for sensitive data
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  );
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");

  next();
};
