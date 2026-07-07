const express = require("express");
const {
  signup,
  login,
  logout,
  getMe,
  googleAuth,
  updateProfile,
  updatePassword,
  signupValidation,
  loginValidation,
  profileValidation,
  passwordValidation,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { authLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

// Rate-limited public auth endpoints
router.post("/signup", authLimiter, signupValidation, signup);
router.post("/login", authLimiter, loginValidation, login);
router.post("/google", authLimiter, googleAuth);

// Protected auth endpoints
router.post("/logout", protect, logout);
router.get("/me", protect, getMe);
router.patch("/profile", protect, profileValidation, updateProfile);
router.patch("/password", protect, passwordValidation, updatePassword);

module.exports = router;
