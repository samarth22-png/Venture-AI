const Startup = require("../models/Startup");
const Chat = require("../models/Chat");
const { generateAnalysis } = require("./geminiService");

/**
 * Creates a startup with AI-generated analysis.
 *
 * @param {string} userId - The authenticated user's ID
 * @param {Object} startupData - Validated startup form data
 * @returns {Promise<Object>} The saved Startup document
 */
const createStartupWithAnalysis = async (userId, startupData) => {
  const {
    startupName,
    description,
    industry,
    country,
    targetAudience,
    budget,
    businessStage,
  } = startupData;

  const parsedBudget = Number(budget);

  // Call Gemini AI service to generate structured analysis
  const analysis = await generateAnalysis({
    startupName: startupName.trim(),
    description: description.trim(),
    industry: industry.trim(),
    country: country.trim(),
    targetAudience: targetAudience.trim(),
    budget: parsedBudget,
    businessStage,
  });

  // Create and save new Startup document
  const newStartup = await Startup.create({
    userId,
    startupName: startupName.trim(),
    description: description.trim(),
    industry: industry.trim(),
    country: country.trim(),
    targetAudience: targetAudience.trim(),
    budget: parsedBudget,
    businessStage,
    analysis,
  });

  return newStartup;
};

/**
 * Returns all startup projects for a given user, sorted by newest first.
 * Uses .lean() for read-only performance.
 *
 * @param {string} userId - The authenticated user's ID
 * @returns {Promise<Array>} List of startup documents
 */
const getUserStartups = async (userId) => {
  return Startup.find({ userId })
    .sort({ createdAt: -1 })
    .lean();
};

/**
 * Returns a specific startup after verifying ownership.
 * Uses .lean() for read-only performance.
 *
 * @param {string} startupId - The startup document ID
 * @param {string} userId - The authenticated user's ID
 * @returns {Promise<Object|null>} The startup document or null
 */
const getStartupById = async (startupId, userId) => {
  const startup = await Startup.findById(startupId).lean();

  if (!startup) return null;

  // Ownership check
  if (startup.userId.toString() !== userId.toString()) {
    const error = new Error("Not authorized to access this project");
    error.statusCode = 403;
    throw error;
  }

  return startup;
};

/**
 * Deletes a startup and its associated chat history (cascading delete).
 *
 * @param {string} startupId - The startup document ID
 * @param {string} userId - The authenticated user's ID
 * @returns {Promise<void>}
 */
const deleteStartup = async (startupId, userId) => {
  const startup = await Startup.findById(startupId);

  if (!startup) {
    const error = new Error("Startup project not found");
    error.statusCode = 404;
    throw error;
  }

  if (startup.userId.toString() !== userId.toString()) {
    const error = new Error("Not authorized to delete this project");
    error.statusCode = 403;
    throw error;
  }

  // Cascading delete: remove associated chat conversations
  await Chat.deleteMany({ startupId });
  await Startup.findByIdAndDelete(startupId);
};

module.exports = {
  createStartupWithAnalysis,
  getUserStartups,
  getStartupById,
  deleteStartup,
};
