const User = require("../models/User");
const { OAuth2Client } = require("google-auth-library");

const googleClient = new OAuth2Client();

/**
 * Register a new user with standard credentials.
 *
 * @param {Object} userData - User registration details
 * @returns {Promise<Object>} The saved User document
 */
const registerUser = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email }).lean();
  if (existingUser) {
    const error = new Error("An account with this email already exists");
    error.statusCode = 400;
    throw error;
  }

  const user = await User.create({ name, email, password });
  return user;
};

/**
 * Authenticate a user with email and password.
 *
 * @param {string} email - User email address
 * @param {string} password - User password
 * @returns {Promise<Object>} Plain user object (excluding password)
 */
const authenticateUser = async (email, password) => {
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  // Convert to plain object and strip password for security
  const userObj = user.toObject();
  delete userObj.password;
  return userObj;
};

/**
 * Authenticate user with Google OAuth token or developer mock payload.
 *
 * @param {string} credential - Google client credential token
 * @returns {Promise<Object>} The User document
 */
const authenticateGoogle = async (credential) => {
  let payload;
  const isMockMode =
    process.env.NODE_ENV !== "production" &&
    (!process.env.GOOGLE_CLIENT_ID ||
      process.env.GOOGLE_CLIENT_ID === "YOUR_GOOGLE_CLIENT_ID_HERE");

  if (isMockMode) {
    try {
      // Decode base64 mock credential
      payload = JSON.parse(Buffer.from(credential, "base64").toString("utf-8"));
      if (!payload.mock) {
        throw new Error("Invalid mock token format");
      }
    } catch (err) {
      console.error("Mock Google auth decoding error:", err);
      const error = new Error("Invalid mock Google token");
      error.statusCode = 400;
      throw error;
    }
  } else {
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch (err) {
      console.error("Google verifyIdToken error:", err);
      const error = new Error("Google token verification failed");
      error.statusCode = 401;
      throw error;
    }
  }

  const { sub: googleId = `mock_${payload.email}`, email, name, picture } = payload;

  if (!email) {
    const error = new Error("Unable to get email from Google account");
    error.statusCode = 400;
    throw error;
  }

  // Check if user already exists with this googleId
  let user = await User.findOne({ googleId });

  if (!user) {
    // Check if a user with this email exists (signed up with email/password)
    user = await User.findOne({ email });

    if (user) {
      // Link Google account to existing user
      user.googleId = googleId;
      user.avatar = user.avatar || picture || "";
      user.authProvider = "google";
      await user.save();
    } else {
      // Create a new user
      user = await User.create({
        name: name || email.split("@")[0],
        email,
        googleId,
        avatar: picture || "",
        authProvider: "google",
      });
    }
  }

  return user;
};

/**
 * Fetch a user profile by ID using lean query.
 *
 * @param {string} userId - User document ID
 * @returns {Promise<Object|null>} The plain user object
 */
const getUserById = async (userId) => {
  return User.findById(userId).lean();
};

/**
 * Update user's profile name.
 *
 * @param {string} userId - User's ObjectId
 * @param {string} name - New name
 * @returns {Promise<Object>} Updated plain user object
 */
const updateProfile = async (userId, name) => {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  user.name = name.trim();
  await user.save();

  const userObj = user.toObject();
  delete userObj.password;
  return userObj;
};

/**
 * Update user's local password.
 *
 * @param {string} userId - User's ObjectId
 * @param {string} currentPassword - Current password
 * @param {string} newPassword - New password
 * @returns {Promise<void>}
 */
const updatePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select("+password");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  if (user.authProvider === "google") {
    const error = new Error("Accounts using Google Sign-In cannot change local passwords.");
    error.statusCode = 400;
    throw error;
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    const error = new Error("Incorrect current password");
    error.statusCode = 401;
    throw error;
  }

  user.password = newPassword;
  await user.save();
};

module.exports = {
  registerUser,
  authenticateUser,
  authenticateGoogle,
  getUserById,
  updateProfile,
  updatePassword,
};
