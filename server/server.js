const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const dotenv = require("dotenv");
const { connectDB } = require("./config/db");
const { sanitizeInput } = require("./middleware/sanitize");
const { apiLimiter } = require("./middleware/rateLimiter");

// Load environment variables
dotenv.config();

// Connect to MongoDB eagerly in local mode; serverless awaits connectDB() per request
if (!process.env.VERCEL) {
  connectDB();
}

const app = express();

// Trust Render / Vercel reverse-proxy for accurate client IP (needed for rate limiting)
app.set("trust proxy", 1);

// --------------- Security Middleware ---------------
app.use(helmet());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CORS — supports comma-separated CLIENT_URL list plus same-origin & Vercel deployment URLs
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

for (const envHost of [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]) {
  if (envHost) {
    allowedOrigins.push(`https://${envHost}`);
  }
}

app.use(
  cors((req, callback) => {
    const origin = req.header("Origin");
    const host = req.header("Host");
    const isSameHost =
      Boolean(origin && host) &&
      (origin === `https://${host}` || origin === `http://${host}`);

    if (!origin || isSameHost || allowedOrigins.includes(origin)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(new Error(`CORS: Origin ${origin} is not allowed`));
  })
);

// Add X-Accel-Buffering: no to SSE responses so Render/nginx doesn't buffer the stream
app.use((req, res, next) => {
  if (req.path.includes("/chats/stream")) {
    res.setHeader("X-Accel-Buffering", "no");
  }
  next();
});

// NoSQL injection prevention
app.use(sanitizeInput);

// Ensure MongoDB connection before API routes (important for serverless cold starts)
app.use("/api", async (req, res, next) => {
  if (req.path === "/health") return next();
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// General API rate limiter
app.use("/api", apiLimiter);

// --------------- Routes ---------------
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/startups", require("./routes/startupRoutes"));
app.use("/api/chats", require("./routes/chatRoutes"));

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is healthy",
    data: { status: "ok", timestamp: new Date().toISOString() },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found", data: null });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err);
  const statusCode = err.statusCode || 500;
  const message =
    process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Internal server error";
  res.status(statusCode).json({ success: false, message, data: null });
});

// --------------- Start Server ---------------
const PORT = process.env.PORT || 5000;
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 VentureAI Server running on port ${PORT}`);
    console.log(`📡 Environment: ${process.env.NODE_ENV || "development"}`);
  });
}

module.exports = app;
