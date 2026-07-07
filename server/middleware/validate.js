const { body, validationResult } = require("express-validator");

/**
 * Sends a standardized 400 response if express-validator found errors.
 * Use as the last middleware in a validation chain.
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      data: null,
    });
  }
  next();
};

/**
 * Validation rules for creating a new startup analysis.
 */
const startupValidation = [
  body("startupName")
    .trim()
    .notEmpty()
    .withMessage("Startup name is required")
    .isLength({ max: 100 })
    .withMessage("Startup name cannot exceed 100 characters"),
  body("description")
    .trim()
    .notEmpty()
    .withMessage("Startup description is required")
    .isLength({ max: 2000 })
    .withMessage("Description cannot exceed 2000 characters"),
  body("industry")
    .trim()
    .notEmpty()
    .withMessage("Industry is required"),
  body("country")
    .trim()
    .notEmpty()
    .withMessage("Country is required"),
  body("targetAudience")
    .trim()
    .notEmpty()
    .withMessage("Target audience is required"),
  body("budget")
    .notEmpty()
    .withMessage("Estimated budget is required")
    .isFloat({ gt: 0 })
    .withMessage("Budget must be a positive number"),
  body("businessStage")
    .notEmpty()
    .withMessage("Business stage is required")
    .isIn(["Idea", "MVP", "Existing Business"])
    .withMessage("Invalid business stage. Must be Idea, MVP, or Existing Business"),
  handleValidationErrors,
];

module.exports = { startupValidation, handleValidationErrors };
