/**
 * Converts a raw text string into a clean array of bullet points.
 * Mirrors the behavior of the existing textToBullets in AnalysisCard.jsx.
 */
export const textToBullets = (text) => {
  if (!text || typeof text !== "string") return [];

  const raw = text
    .replace(/\r\n/g, "\n")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\n\d+[.)]\s+/g, "\n||BULLET||")
    .replace(/^\d+[.)]\s+/g, "||BULLET||")
    .replace(/\n[-*•]\s+/g, "\n||BULLET||")
    .replace(/^[-*•]\s+/g, "||BULLET||")
    .replace(/\n{2,}/g, "\n||BULLET||")
    .replace(/\n/g, " ");

  const parts = raw.split("||BULLET||");
  const bullets = [];

  for (const part of parts) {
    const clean = part.trim();
    if (!clean) continue;

    if (clean.length <= 160) {
      bullets.push(clean);
    } else {
      const sentences = clean.match(/[^.!?]+[.!?]+/g) || [clean];
      sentences.forEach((s) => {
        const sc = s.trim();
        if (sc.length > 8) bullets.push(sc);
      });
    }
  }

  return bullets.filter((b, i, arr) => b && arr.indexOf(b) === i);
};

/**
 * Computes a reproducibility score from 0 to 100 based on completeness
 * of the startup profile input and generated AI analysis contents.
 */
export const calculateStartupReadiness = (startup) => {
  if (!startup) return 0;
  let score = 0;

  // 1. Profile Completeness (max 30 points)
  if (startup.startupName) score += 5;
  if (startup.description) {
    const len = startup.description.trim().length;
    if (len > 100) score += 10;
    else if (len > 20) score += 5;
  }
  if (startup.industry) score += 3;
  if (startup.country) score += 3;
  if (startup.targetAudience) score += 3;
  if (startup.budget > 0) score += 3;
  if (startup.businessStage) score += 3;

  // 2. Analysis Completeness (max 70 points)
  const analysis = startup.analysis;
  if (analysis) {
    if (analysis.executiveSummary) score += 10;
    if (analysis.marketAnalysis) score += 10;
    if (analysis.targetAudienceAnalysis) score += 5;
    if (analysis.businessModel) score += 10;
    if (analysis.revenueModel) score += 10;
    if (analysis.competitorAnalysis) score += 5;

    // SWOT
    const swot = analysis.swot;
    if (swot) {
      if (swot.strengths?.length > 0) score += 5;
      if (swot.weaknesses?.length > 0) score += 5;
      if (swot.opportunities?.length > 0) score += 5;
      if (swot.threats?.length > 0) score += 5;
    }
  }

  return Math.min(100, score);
};

/**
 * Deterministically determines the overall risk rating based on
 * the quantity of identified risks and SWOT threats.
 */
export const calculateRiskLevel = (startup) => {
  if (!startup) return "Low";
  const risksCount = startup.analysis?.risks?.length || 0;
  const threatsCount = startup.analysis?.swot?.threats?.length || 0;
  const totalRiskSignals = risksCount + threatsCount;

  if (totalRiskSignals >= 8) return "High";
  if (totalRiskSignals >= 4) return "Moderate";
  return "Low";
};

/**
 * Classifies an individual risk text string using keyword mapping.
 */
const classifyRiskText = (riskText) => {
  const text = riskText.toLowerCase();
  if (/\b(market|demand|adoption|customer|user|audience|acquisition)\b/.test(text)) return "Market";
  if (/\b(cash|funding|cost|revenue|capital|budget|pricing|margin|finance|financial)\b/.test(text)) return "Financial";
  if (/\b(operations|supply|hiring|logistics|team|execution|processes|operational)\b/.test(text)) return "Operational";
  if (/\b(competitor|competition|differentiation|alternative|rivals|substitute)\b/.test(text)) return "Competition";
  if (/\b(legal|regulation|compliance|tax|policy|law|governmental|patent|ip)\b/.test(text)) return "Regulatory";
  if (/\b(technology|security|scalability|infrastructure|software|hardware|bug|dev)\b/.test(text)) return "Technology";
  return "Other";
};

/**
 * Aggregates a list of risk strings into chartable count distributions.
 */
export const classifyRisks = (risksArray) => {
  const categories = ["Market", "Financial", "Operational", "Competition", "Regulatory", "Technology", "Other"];
  const counts = {};
  categories.forEach((cat) => {
    counts[cat] = 0;
  });

  if (Array.isArray(risksArray)) {
    risksArray.forEach((risk) => {
      const cat = classifyRiskText(risk);
      counts[cat] = (counts[cat] || 0) + 1;
    });
  }

  return categories.map((cat) => ({
    name: cat,
    value: counts[cat],
  }));
};

/**
 * Classifies an individual opportunity text string using keyword mapping.
 */
const classifyOpportunityText = (oppText) => {
  const text = oppText.toLowerCase();
  if (/\b(expansion|global|geographic|international|scale|scaling|segment|new market)\b/.test(text)) return "Market Expansion";
  if (/\b(product|feature|service|offering|quality|ux|experience|design)\b/.test(text)) return "Product";
  if (/\b(partnership|alliance|collaboration|affiliate|channel|integration)\b/.test(text)) return "Partnership";
  if (/\b(revenue|monetize|pricing|subscription|tier|sales|upsell|cross-sell)\b/.test(text)) return "Revenue";
  if (/\b(technology|ai|automation|ml|infrastructure|software|algorithm|r&d)\b/.test(text)) return "Technology";
  if (/\b(customer|user|engagement|retention|marketing|referral|viral|growth)\b/.test(text)) return "Customer Growth";
  return "Other";
};

/**
 * Aggregates a list of opportunity strings into chartable count distributions.
 */
export const classifyOpportunities = (oppArray) => {
  const categories = ["Market Expansion", "Product", "Partnership", "Revenue", "Technology", "Customer Growth", "Other"];
  const counts = {};
  categories.forEach((cat) => {
    counts[cat] = 0;
  });

  if (Array.isArray(oppArray)) {
    oppArray.forEach((opp) => {
      const cat = classifyOpportunityText(opp);
      counts[cat] = (counts[cat] || 0) + 1;
    });
  }

  return categories.map((cat) => ({
    name: cat,
    value: counts[cat],
  }));
};

/**
 * Evaluates startup properties and returns 3-5 founder guidance insights.
 */
export const generateFounderInsights = (startup, readiness, riskLevel) => {
  if (!startup) return [];
  const insights = [];

  // Insight 1: Readiness Level
  if (readiness < 75) {
    insights.push({
      type: "warning",
      title: "Increase Planning Detail",
      message: "Your overall Startup Readiness Score is below 75. Consider adding detail to your product description or exploring advisor queries to build out missing sections.",
    });
  } else {
    insights.push({
      type: "success",
      title: "Strong Planning Core",
      message: "Your Startup Readiness Score shows solid business plan coverage. Focus on customer validation and initial market discovery tasks.",
    });
  }

  // Insight 2: SWOT Balance & Risks
  const threatsCount = startup.analysis?.swot?.threats?.length || 0;
  const strengthsCount = startup.analysis?.swot?.strengths?.length || 0;
  if (threatsCount > strengthsCount || riskLevel === "High") {
    insights.push({
      type: "danger",
      title: "Address Threat-Heavy SWOT",
      message: "Your planning analysis indicates substantial threats or high risk factors. Ensure you validate competitive barriers and pricing assumptions.",
    });
  } else {
    insights.push({
      type: "success",
      title: "Favorable SWOT Balance",
      message: "Your strengths and opportunities outweigh threats. Leverage your core competitive advantages to secure initial validation.",
    });
  }

  // Insight 3: Opportunities Focus
  const opportunitiesCount = startup.analysis?.growthOpportunities?.length || 0;
  if (opportunitiesCount > 5) {
    insights.push({
      type: "info",
      title: "Prioritize Growth Initiatives",
      message: "A large number of growth opportunities are identified. Avoid dilute execution; prioritize 1 or 2 core initiatives to start.",
    });
  }

  // Insight 4: Budget Specifics
  const budget = startup.budget || 0;
  if (budget < 30000) {
    insights.push({
      type: "info",
      title: "Lean Budget Validation",
      message: `With a lean budget of $${budget.toLocaleString()}, focus on zero-cost organic marketing, customer interviews, and creating a simple landing page before writing software.`,
    });
  } else if (budget >= 150000) {
    insights.push({
      type: "success",
      title: "Allocate Capital for Product & Launch",
      message: `Your budget of $${budget.toLocaleString()} is sufficient to coordinate structured product engineering and initial acquisition campaigns.`,
    });
  }

  return insights;
};

/**
 * Parses the AI-generated analysis text to extract budget category allocations.
 * Strategy:
 *  1. Scan revenueModel + financialProjection + description for lines containing
 *     a known category label and a percentage (e.g. "Marketing: 30%") or an
 *     absolute dollar value (e.g. "Development: $15,000").
 *  2. If at least 2 named categories are found, normalise them to percentages and return.
 *  3. Otherwise, fall back to a deterministic, stage-based heuristic allocation.
 */
export const parseBudgetCategoryAllocations = (startup) => {
  if (!startup) return [];

  const CATEGORIES = [
    { key: "product",     label: "Product / Dev",   regex: /\b(product|development|engineering|software|tech|build|mvp)\b/ },
    { key: "marketing",   label: "Marketing",        regex: /\b(marketing|advertising|ads|promotion|brand|awareness|growth hacking)\b/ },
    { key: "operations",  label: "Operations",       regex: /\b(operations|overhead|office|admin|infrastructure|cloud|hosting|server)\b/ },
    { key: "talent",      label: "Talent / HR",      regex: /\b(talent|hiring|hr|salaries|salary|team|staff|payroll|recruitment)\b/ },
    { key: "sales",       label: "Sales",            regex: /\b(sales|business development|bd|customer acquisition|outbound)\b/ },
    { key: "reserves",    label: "Reserves",         regex: /\b(reserve|contingency|buffer|emergency|runway|working capital)\b/ },
  ];

  // Combine all text sources
  const combinedText = [
    startup.description || "",
    startup.analysis?.revenueModel || "",
    startup.analysis?.financialProjection || "",
    startup.analysis?.businessModel || "",
  ].join("\n");

  const lines = combinedText.split(/\n/);
  const found = {};

  for (const line of lines) {
    const lc = line.toLowerCase();

    // Try percentage match: "Marketing: 30%" or "Marketing – 30%"
    const pctMatch = line.match(/([a-zA-Z /&]+?)\s*[:\-–]\s*(\d+(?:\.\d+)?)\s*%/);
    if (pctMatch) {
      const rawLabel = pctMatch[1].trim().toLowerCase();
      const pct = parseFloat(pctMatch[2]);
      for (const cat of CATEGORIES) {
        if (cat.regex.test(rawLabel) && !found[cat.key]) {
          found[cat.key] = { label: cat.label, value: pct };
        }
      }
      continue;
    }

    // Try dollar match: "Development: $15,000" or "$50k for Marketing"
    const dollarMatch = line.match(/\$\s*([\d,]+(?:\.\d+)?)\s*[kKmM]?\s*(?:for\s+)?([a-zA-Z /&]+)/i)
                     || line.match(/([a-zA-Z /&]+?)\s*[:\-–]\s*\$\s*([\d,]+(?:\.\d+)?)/i);
    if (dollarMatch) {
      for (const cat of CATEGORIES) {
        if (cat.regex.test(lc) && !found[cat.key]) {
          // Use a unit value; we'll normalise later
          const rawVal = dollarMatch[1] || dollarMatch[2];
          let numeric = parseFloat(String(rawVal).replace(/,/g, ""));
          if (/k/i.test(line)) numeric *= 1000;
          if (/m/i.test(line)) numeric *= 1000000;
          found[cat.key] = { label: cat.label, value: numeric };
        }
      }
    }
  }

  // If at least 2 categories were extracted from text, normalise to % and return
  const parsedKeys = Object.keys(found);
  if (parsedKeys.length >= 2) {
    const total = parsedKeys.reduce((sum, k) => sum + found[k].value, 0);
    if (total > 0) {
      return parsedKeys.map((k) => ({
        name: found[k].label,
        value: Math.round((found[k].value / total) * 100),
      }));
    }
  }

  // Fallback: deterministic stage-based allocation
  const stage = (startup.businessStage || "idea").toLowerCase();

  if (stage.includes("idea") || stage.includes("concept")) {
    return [
      { name: "Product / Dev",  value: 25 },
      { name: "Marketing",      value: 20 },
      { name: "Operations",     value: 15 },
      { name: "Talent / HR",    value: 20 },
      { name: "Sales",          value: 10 },
      { name: "Reserves",       value: 10 },
    ];
  }

  if (stage.includes("mvp") || stage.includes("early")) {
    return [
      { name: "Product / Dev",  value: 35 },
      { name: "Marketing",      value: 25 },
      { name: "Operations",     value: 15 },
      { name: "Talent / HR",    value: 15 },
      { name: "Sales",          value: 5  },
      { name: "Reserves",       value: 5  },
    ];
  }

  // Existing / growth stage
  return [
    { name: "Product / Dev",  value: 20 },
    { name: "Marketing",      value: 30 },
    { name: "Operations",     value: 20 },
    { name: "Talent / HR",    value: 15 },
    { name: "Sales",          value: 10 },
    { name: "Reserves",       value: 5  },
  ];
};
