const startupService = require("../services/startupService");
const { regenerateAnalysis } = require("../services/startupService");
const reportService = require("../services/reportService");

/**
 * Create a startup and generate AI analysis.
 * POST /api/startups
 */
const createStartup = async (req, res) => {
  try {
    const startup = await startupService.createStartupWithAnalysis(
      req.user._id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Startup analysis generated successfully",
      data: { startup },
    });
  } catch (error) {
    console.error("Error creating startup analysis:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to generate analysis. Please try again.",
      data: null,
    });
  }
};

/**
 * Return all startup projects for the logged-in user.
 * GET /api/startups
 */
const getStartups = async (req, res) => {
  try {
    const startups = await startupService.getUserStartups(req.user._id);

    res.status(200).json({
      success: true,
      message: "Startups retrieved successfully",
      data: { count: startups.length, startups },
    });
  } catch (error) {
    console.error("Error fetching startups:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load startup projects.",
      data: null,
    });
  }
};

/**
 * Return a specific startup project.
 * GET /api/startups/:id
 */
const getStartupById = async (req, res) => {
  try {
    const startup = await startupService.getStartupById(
      req.params.id,
      req.user._id
    );

    if (!startup) {
      return res.status(404).json({
        success: false,
        message: "Startup project not found",
        data: null,
      });
    }

    res.status(200).json({
      success: true,
      message: "Startup retrieved successfully",
      data: { startup },
    });
  } catch (error) {
    console.error("Error fetching startup by ID:", error);

    // Ownership error
    if (error.statusCode === 403) {
      return res.status(403).json({
        success: false,
        message: error.message,
        data: null,
      });
    }

    // Invalid ObjectId format
    if (error.name === "CastError") {
      return res.status(404).json({
        success: false,
        message: "Startup project not found",
        data: null,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to load startup details.",
      data: null,
    });
  }
};

/**
 * Delete a startup project and its associated chat history.
 * DELETE /api/startups/:id
 */
const deleteStartup = async (req, res) => {
  try {
    await startupService.deleteStartup(req.params.id, req.user._id);

    res.status(200).json({
      success: true,
      message: "Startup project deleted successfully",
      data: null,
    });
  } catch (error) {
    console.error("Error deleting startup:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        data: null,
      });
    }

    if (error.name === "CastError") {
      return res.status(404).json({
        success: false,
        message: "Startup project not found",
        data: null,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to delete startup project.",
      data: null,
    });
  }
};

/**
 * Generate and download professional PDF report for a startup.
 * GET /api/startups/:id/report
 */
const downloadReport = async (req, res) => {
  try {
    const startup = await startupService.getStartupById(
      req.params.id,
      req.user._id
    );

    if (!startup) {
      return res.status(404).json({
        success: false,
        message: "Startup project not found",
        data: null,
      });
    }

    // Generate the PDF Buffer
    const pdfBuffer = await reportService.generateStartupPDF(startup);

    // Sanitize filename: remove non-alphanumeric characters, spaces to underscores
    const sanitizedName = startup.startupName
      .replace(/[^a-zA-Z0-9]/g, "_")
      .replace(/__+/g, "_"); // clear duplicate underscores
    const filename = `VentureAI-${sanitizedName}-Report.pdf`;

    // Set Response Headers
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", pdfBuffer.length);

    // Stream/Send Buffer content
    res.status(200).send(pdfBuffer);
  } catch (error) {
    console.error("Error downloading startup report:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        data: null,
      });
    }

    if (error.name === "CastError") {
      return res.status(404).json({
        success: false,
        message: "Startup project not found",
        data: null,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to generate business report.",
      data: null,
    });
  }
};

/**
 * Regenerate AI analysis for an existing startup.
 * POST /api/startups/:id/regenerate
 */
const regenerateStartupAnalysis = async (req, res) => {
  try {
    const updated = await regenerateAnalysis(req.params.id, req.user._id);

    res.status(200).json({
      success: true,
      message: "Startup analysis regenerated successfully",
      data: { startup: updated },
    });
  } catch (error) {
    console.error("Error regenerating startup analysis:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        data: null,
      });
    }

    if (error.name === "CastError") {
      return res.status(404).json({
        success: false,
        message: "Startup project not found",
        data: null,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to regenerate analysis. Please try again.",
      data: null,
    });
  }
};

module.exports = {
  createStartup,
  getStartups,
  getStartupById,
  deleteStartup,
  downloadReport,
  regenerateStartupAnalysis,
};
