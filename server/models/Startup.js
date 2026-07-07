const mongoose = require("mongoose");

const startupSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User ID is required"],
    },
    startupName: {
      type: String,
      required: [true, "Startup name is required"],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Startup description is required"],
      trim: true,
    },
    industry: {
      type: String,
      required: [true, "Industry is required"],
      trim: true,
    },
    country: {
      type: String,
      required: [true, "Country is required"],
      trim: true,
    },
    targetAudience: {
      type: String,
      required: [true, "Target audience is required"],
      trim: true,
    },
    budget: {
      type: Number,
      required: [true, "Estimated budget is required"],
    },
    businessStage: {
      type: String,
      required: [true, "Business stage is required"],
      enum: ["Idea", "MVP", "Existing Business"],
    },
    analysis: {
      executiveSummary: {
        type: String,
        required: [true, "Executive summary is required"],
      },
      marketAnalysis: {
        type: String,
        required: [true, "Market analysis is required"],
      },
      targetAudienceAnalysis: {
        type: String,
        required: [true, "Target audience analysis is required"],
      },
      businessModel: {
        type: String,
        required: [true, "Business model is required"],
      },
      revenueModel: {
        type: String,
        required: [true, "Revenue model is required"],
      },
      swot: {
        strengths: {
          type: [String],
          default: [],
        },
        weaknesses: {
          type: [String],
          default: [],
        },
        opportunities: {
          type: [String],
          default: [],
        },
        threats: {
          type: [String],
          default: [],
        },
      },
      financialProjection: {
        type: String,
        required: [true, "Financial projection is required"],
      },
      competitorAnalysis: {
        type: String,
        required: [true, "Competitor analysis is required"],
      },
      competitors: {
        type: [
          {
            name: { type: String, trim: true },
            description: { type: String, trim: true },
            differentiator: { type: String, trim: true },
          },
        ],
        default: [],
      },
      risks: {
        type: [String],
        default: [],
      },
      growthOpportunities: {
        type: [String],
        default: [],
      },
    },
  },
  {
    timestamps: true,
  }
);

// Index for fast user-scoped queries (dashboard, listing)
startupSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Startup", startupSchema);
