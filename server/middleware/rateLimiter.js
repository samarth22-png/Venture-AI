const rateLimit = require("express-rate-limit");

/**
 * Rate limiter for authentication endpoints (login, signup, google).
 * Prevents brute-force and credential-stuffing attacks.
 * Window: 15 minutes | Max: 15 requests per IP.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again after 15 minutes.",
    data: null,
  },
});

/**
 * General API rate limiter for all routes.
 * Window: 15 minutes | Max: 100 requests per IP.
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please slow down.",
    data: null,
  },
});

module.exports = { authLimiter, apiLimiter };
