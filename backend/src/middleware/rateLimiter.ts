import rateLimit from "express-rate-limit";

/**
 * General API rate limiter - 500 requests per 15 minutes (for development)
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: "Too many requests from this IP, please try again later",
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === "/health";
  },
});

/**
 * Strict rate limiter for auth endpoints - 50 attempts per 15 minutes (for development)
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50,
  skipSuccessfulRequests: true, // Only count failed attempts
  message: "Too many authentication attempts, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Payment processing rate limiter - 200 requests per hour
 */
export const paymentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 200,
  message: "Too many payment processing requests, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Report generation rate limiter - 100 reports per hour
 */
export const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 100,
  message: "Too many report generation requests, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
});
