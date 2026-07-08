const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { startupValidation } = require("../middleware/validate");
const {
  createStartup,
  getStartups,
  getStartupById,
  deleteStartup,
  downloadReport,
  regenerateStartupAnalysis,
} = require("../controllers/startupController");

// All routes here are protected by JWT authentication middleware
router.use(protect);

// Routes for /api/startups
router.route("/")
  .post(startupValidation, createStartup)
  .get(getStartups);

// Routes for /api/startups/:id
router.route("/:id")
  .get(getStartupById)
  .delete(deleteStartup);

router.get("/:id/report", downloadReport);
router.post("/:id/regenerate", regenerateStartupAnalysis);

module.exports = router;
