const { GoogleGenerativeAI } = require("@google/generative-ai");

// --------------- Singleton Gemini Client ---------------
let genAIInstance = null;

/**
 * Returns a singleton GoogleGenerativeAI instance.
 * Avoids re-creating the client on every request.
 */
const getGenAI = () => {
  if (!genAIInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "YOUR_GEMINI_API_KEY_HERE" || apiKey.startsWith("YOUR_")) {
      return null;
    }
    genAIInstance = new GoogleGenerativeAI(apiKey);
  }
  return genAIInstance;
};

/**
 * Retry wrapper with exponential backoff.
 *
 * @param {Function} fn - Async function to retry
 * @param {number} maxRetries - Maximum number of retries (default: 2)
 * @returns {Promise<*>} Result of the function
 */
const withRetry = async (fn, maxRetries = 2) => {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries) throw error;
      const delay = Math.pow(2, attempt) * 1000; // 1s, 2s
      console.warn(`⚠️ Gemini API attempt ${attempt + 1} failed. Retrying in ${delay}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
};

/**
 * Generates structured startup analysis using Google Gemini.
 * Falls back to high-quality mock data if API key is not configured or fails.
 *
 * @param {Object} startupData - The startup details submitted by the user
 * @returns {Promise<Object>} The structured analysis object matching MongoDB schema
 */
const generateAnalysis = async (startupData) => {
  const genAI = getGenAI();

  if (!genAI) {
    if (process.env.NODE_ENV !== "test" && process.env.NODE_ENV !== "development") {
      throw new Error("Gemini API key is not configured. Live AI startup analysis is unavailable.");
    }
    console.warn("⚠️ GEMINI_API_KEY is not configured or has placeholder value. Using mock startup analysis service.");
    // Simulate slight delay to feel like a real API call
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return getMockAnalysis(startupData);
  }

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.7,
        maxOutputTokens: 8192,
      },
    });

    const prompt = `You are an expert venture capitalist, startup advisor, and business analyst. 
Analyze the following startup idea and generate a detailed business analysis.

Startup Details:
- Startup Name: ${startupData.startupName}
- Industry: ${startupData.industry}
- Target Audience: ${startupData.targetAudience}
- Business Stage: ${startupData.businessStage}
- Country: ${startupData.country}
- Estimated Budget: $${Number(startupData.budget).toLocaleString()}
- Description: ${startupData.description}

You must return ONLY a raw JSON object. Do not wrap it in markdown code blocks or plain text. 
The JSON object must match this schema exactly:
{
  "executiveSummary": "A concise, professional summary of the startup, its unique value proposition, and why it will succeed.",
  "marketAnalysis": "Detailed analysis of the current market size, trends, growth potential, and key drivers in the industry specifically for ${startupData.country}.",
  "targetAudienceAnalysis": "Detailed segment profiling of the target audience (${startupData.targetAudience}), their core demographics, behaviors, and specific pain points that this startup addresses.",
  "businessModel": "Clear explanation of how the business creates, delivers, and captures value (core value proposition, key partnerships, activities, and resources).",
  "revenueModel": "Description of the monetization strategy, subscription/pricing structure, and projected income streams.",
  "swot": {
    "strengths": ["Detail strength 1", "Detail strength 2", "Detail strength 3", "Detail strength 4"],
    "weaknesses": ["Detail weakness 1", "Detail weakness 2", "Detail weakness 3", "Detail weakness 4"],
    "opportunities": ["Detail opportunity 1", "Detail opportunity 2", "Detail opportunity 3", "Detail opportunity 4"],
    "threats": ["Detail threat 1", "Detail threat 2", "Detail threat 3", "Detail threat 4"]
  },
  "financialProjection": "Analysis of startup expenses, projected cash flow, break-even point, and high-level 3-year projection using the budget of $${Number(startupData.budget).toLocaleString()} as the baseline.",
  "competitorAnalysis": "A comprehensive narrative analysis of the competitive landscape in the ${startupData.industry} sector in ${startupData.country} and globally. Name REAL, SPECIFIC competitor companies by their actual brand names (e.g. Salesforce, HubSpot, Zoho, Notion, etc. — use names that genuinely operate in this industry). Describe what each named competitor does, their market position, and the startup's direct competitive advantages over each of them.",
  "competitors": [
    { "name": "Actual Company Name 1", "description": "What this company does and its market position", "differentiator": "How the startup beats this competitor specifically" },
    { "name": "Actual Company Name 2", "description": "What this company does and its market position", "differentiator": "How the startup beats this competitor specifically" },
    { "name": "Actual Company Name 3", "description": "What this company does and its market position", "differentiator": "How the startup beats this competitor specifically" },
    { "name": "Actual Company Name 4", "description": "What this company does and its market position", "differentiator": "How the startup beats this competitor specifically" }
  ],
  "risks": ["Risk 1", "Risk 2", "Risk 3", "Risk 4"],
  "growthOpportunities": ["Opportunity 1", "Opportunity 2", "Opportunity 3", "Opportunity 4"]
}

CRITICAL: For the competitors array, you MUST use real, actual company names that genuinely compete in the ${startupData.industry} industry. Do NOT use placeholder names like "Company A" or generic descriptions. Research real competitors.
Ensure all SWOT points, risks, and growth opportunities contain exactly 4 professional, detailed bullets. Keep description text paragraphs clean and highly analytical.`;

    const parsedAnalysis = await withRetry(async () => {
      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      return JSON.parse(responseText);
    });

    // Strict schema sanitization to match Startup model
    const cleanString = (val, defaultVal = "") => {
      if (typeof val === "string") return val.trim();
      if (Array.isArray(val)) return val.join("\n").trim();
      if (typeof val === "object" && val !== null) {
        return Object.entries(val)
          .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
          .join("\n");
      }
      return val !== undefined && val !== null ? String(val).trim() : defaultVal;
    };

    const cleanStringArray = (arr) => {
      if (!Array.isArray(arr)) {
        if (typeof arr === "string" && arr.trim().length > 0) {
          return arr.split(/\n+|- /).map((s) => s.trim()).filter(Boolean);
        }
        return [];
      }
      return arr.map((item) => cleanString(item)).filter((item) => item.length > 0);
    };

    // Build the final sanitized object matching MongoDB schema
    const swot = parsedAnalysis.swot || {};

    // Sanitize competitors array: ensure each entry has name, description, differentiator
    const cleanCompetitors = (arr) => {
      if (!Array.isArray(arr)) return [];
      return arr
        .map((c) => ({
          name: cleanString(c?.name || ""),
          description: cleanString(c?.description || ""),
          differentiator: cleanString(c?.differentiator || ""),
        }))
        .filter((c) => c.name.length > 0);
    };

    const sanitizedAnalysis = {
      executiveSummary: cleanString(parsedAnalysis.executiveSummary, "Executive summary generation failed."),
      marketAnalysis: cleanString(parsedAnalysis.marketAnalysis, "Market analysis generation failed."),
      targetAudienceAnalysis: cleanString(parsedAnalysis.targetAudienceAnalysis, "Target segment analysis failed."),
      businessModel: cleanString(parsedAnalysis.businessModel, "Business model definition failed."),
      revenueModel: cleanString(parsedAnalysis.revenueModel, "Revenue model description failed."),
      swot: {
        strengths: cleanStringArray(swot.strengths),
        weaknesses: cleanStringArray(swot.weaknesses),
        opportunities: cleanStringArray(swot.opportunities),
        threats: cleanStringArray(swot.threats),
      },
      financialProjection: cleanString(parsedAnalysis.financialProjection, "Financial projections calculation failed."),
      competitorAnalysis: cleanString(parsedAnalysis.competitorAnalysis, "Competitor landscape study failed."),
      competitors: cleanCompetitors(parsedAnalysis.competitors),
      risks: cleanStringArray(parsedAnalysis.risks),
      growthOpportunities: cleanStringArray(parsedAnalysis.growthOpportunities),
    };

    // Ensure SWOT arrays have at least some default elements if empty to keep layout balanced
    if (sanitizedAnalysis.swot.strengths.length === 0) {
      sanitizedAnalysis.swot.strengths = ["Strong value proposition alignment."];
    }
    if (sanitizedAnalysis.swot.weaknesses.length === 0) {
      sanitizedAnalysis.swot.weaknesses = ["Initial market penetration constraints."];
    }
    if (sanitizedAnalysis.swot.opportunities.length === 0) {
      sanitizedAnalysis.swot.opportunities = ["Regional digital service demand growth."];
    }
    if (sanitizedAnalysis.swot.threats.length === 0) {
      sanitizedAnalysis.swot.threats = ["Rapid copycat response by local competitors."];
    }

    if (sanitizedAnalysis.risks.length === 0) {
      sanitizedAnalysis.risks = ["Market adoption barriers.", "Capital runways constraints."];
    }
    if (sanitizedAnalysis.growthOpportunities.length === 0) {
      sanitizedAnalysis.growthOpportunities = ["Partnership ecosystems scaling.", "Mobile client development."];
    }

    return sanitizedAnalysis;
  } catch (error) {
    console.error("❌ Gemini Service Error:", error.message);
    if (process.env.NODE_ENV !== "test" && process.env.NODE_ENV !== "development") {
      throw new Error(`Gemini analysis generation failed: ${error.message}`);
    }
    console.warn("Falling back to customized mock analysis data.");
    return getMockAnalysis(startupData);
  }
};

/**
 * Industry-aware competitor lookup for mock mode.
 * Maps common industry strings to real, verified competitors with accurate descriptions.
 */
const getMockCompetitors = (startupName, industry, country, targetAudience) => {
  const ind = (industry || "").toLowerCase();

  // ── FinTech / Finance / Accounting / Blockchain ──────────────────────────
  if (/fintech|finance|financial|accounting|banking|payment|blockchain|crypto|insurtech/.test(ind)) {
    return {
      competitorAnalysis: `The FinTech landscape in ${country} is crowded with both global platforms and dominant local players. Key direct competitors include Tally Solutions (India's most-used SMB accounting software), Zoho Books (cloud finance suite popular across Asia), QuickBooks by Intuit (global small-business accounting leader), and Khatabook (India-first digital ledger app for micro-businesses). ${startupName} differentiates through AI-driven financial intelligence, predictive cash-flow analysis, and a UX built specifically for ${targetAudience} — capabilities absent in traditional bookkeeping tools.`,
      competitors: [
        {
          name: "Tally Solutions",
          description: "India's dominant SMB accounting and ERP software with over 2 million businesses using it for bookkeeping, GST filing, and inventory management.",
          differentiator: `Unlike Tally's desktop-first, form-heavy interface, ${startupName} delivers cloud-native AI budgeting intelligence with real-time forecasting tailored for ${targetAudience} who need actionable insights, not just ledgers.`
        },
        {
          name: "Zoho Books",
          description: "Cloud-based accounting software from Zoho targeting SMBs across Asia-Pacific, covering invoicing, GST compliance, and expense tracking.",
          differentiator: `While Zoho Books focuses on compliance workflows, ${startupName} goes further with AI-powered financial planning, spending pattern analysis, and proactive advisory alerts for ${targetAudience}.`
        },
        {
          name: "QuickBooks (Intuit)",
          description: "The global leader in small-business accounting software, widely used for payroll, invoicing, and tax preparation across 180+ countries.",
          differentiator: `QuickBooks lacks deep localisation for ${country} tax structures and SMB workflows. ${startupName} is built ground-up for ${country}'s regulatory environment with vernacular support and local payment integrations.`
        },
        {
          name: "Khatabook",
          description: "Indian digital ledger and credit-tracking app serving millions of micro and small businesses with simple cash-flow recording via mobile.",
          differentiator: `Khatabook addresses basic ledger recording but provides no planning intelligence. ${startupName} replaces reactive record-keeping with proactive AI financial advisory, budget optimisation, and growth projections.`
        }
      ]
    };
  }

  // ── Healthcare / HealthTech / MedTech ─────────────────────────────────────
  if (/health|medtech|medical|hospital|pharma|biotech|wellness|telemedicine/.test(ind)) {
    return {
      competitorAnalysis: `The HealthTech market in ${country} is rapidly maturing with global platforms competing alongside strong regional incumbents. Key competitors include Practo (India's largest doctor-discovery and teleconsultation platform), PharmEasy (online pharmacy and diagnostics aggregator), 1mg (health platform covering medicines, lab tests, and teleconsults), and Apollo 247 (digital health ecosystem from Apollo Hospitals). ${startupName} carves out a differentiated position through AI-personalised health recommendations and predictive diagnostics unavailable in appointment-booking-first platforms.`,
      competitors: [
        {
          name: "Practo",
          description: "India's leading digital health platform connecting patients with doctors for online consultations, appointments, and medical records management.",
          differentiator: `Practo focuses on doctor discovery and appointment booking. ${startupName} adds AI-powered symptom analysis and personalised treatment pathways that guide ${targetAudience} beyond scheduling.`
        },
        {
          name: "PharmEasy",
          description: "One of India's largest online pharmacy and diagnostics platforms offering medicine delivery, lab tests, and teleconsultations.",
          differentiator: `PharmEasy is a fulfilment platform. ${startupName} delivers proactive preventive-health intelligence and continuous wellness monitoring, shifting ${targetAudience} from reactive to preventive care.`
        },
        {
          name: "1mg (Tata)",
          description: "Comprehensive digital health platform by Tata offering medicines, lab tests, health content, and doctor consultations across India.",
          differentiator: `1mg relies on search-driven discovery. ${startupName} uses AI to surface contextualised health insights and care-plan recommendations before the user even knows they need them.`
        },
        {
          name: "Apollo 247",
          description: "Digital health super-app by Apollo Hospitals offering teleconsultations, pharmacy, and health records backed by a 40-year clinical brand.",
          differentiator: `Apollo 247's strength is clinical credibility; its weakness is enterprise UX complexity. ${startupName} delivers a consumer-grade, AI-first experience accessible to ${targetAudience} without hospital infrastructure.`
        }
      ]
    };
  }

  // ── EdTech / Education ────────────────────────────────────────────────────
  if (/edtech|education|learning|e-learning|online course|tutoring|skill|training/.test(ind)) {
    return {
      competitorAnalysis: `The EdTech market in ${country} has seen explosive investment and intense competition. Key players include BYJU'S (India's most-funded EdTech with K-12 and competitive exam prep), Unacademy (subscription-based live tutoring platform), Coursera (global MOOC platform with university partnerships), and upGrad (higher-education and professional upskilling platform). ${startupName} competes by offering adaptive AI-driven personalised learning paths and granular skill-gap analysis, features the broadcast-first incumbents lack.`,
      competitors: [
        {
          name: "BYJU'S",
          description: "India's largest EdTech company offering personalised K-12 learning, competitive exam prep, and coding via proprietary video-first content.",
          differentiator: `BYJU'S relies on pre-recorded video and high-pressure sales. ${startupName} delivers real-time adaptive learning with continuous mastery tracking for ${targetAudience} at a fraction of the cost.`
        },
        {
          name: "Unacademy",
          description: "Live tutoring and subscription learning platform covering competitive exams, K-12, and skill-based courses with 10,000+ educators.",
          differentiator: `Unacademy's model is cohort-based and schedule-bound. ${startupName}'s AI personalises pace, content depth, and revision cycles to each learner's unique progression data.`
        },
        {
          name: "Coursera",
          description: "Global MOOC platform partnering with 300+ universities offering accredited online certificates and degrees across every major domain.",
          differentiator: `Coursera's strength is credential prestige; its weakness is one-size-fits-all curriculum. ${startupName} tailors content sequencing to ${country}'s industry demands and ${targetAudience}'s specific skill gaps.`
        },
        {
          name: "upGrad",
          description: "India's leading higher-education and professional upskilling platform targeting working professionals with degree-equivalent programmes.",
          differentiator: `upGrad serves long-form degree journeys. ${startupName} accelerates targeted skill acquisition with bite-sized, AI-curated modules that respect ${targetAudience}'s time constraints.`
        }
      ]
    };
  }

  // ── E-Commerce / Retail Tech ──────────────────────────────────────────────
  if (/e-commerce|ecommerce|retail|marketplace|d2c|direct.to.consumer|shopping/.test(ind)) {
    return {
      competitorAnalysis: `The e-commerce and retail technology space in ${country} is dominated by well-funded incumbents. Key competitors include Shopify (global leading e-commerce platform for independent retailers), Amazon (dominant marketplace with seller fulfilment infrastructure), Flipkart (India's largest domestic marketplace owned by Walmart), and Meesho (social commerce platform targeting Tier 2/3 India). ${startupName} stands apart by delivering AI-driven inventory forecasting, dynamic pricing intelligence, and community-commerce features that none of these one-size-fits-all platforms offer.`,
      competitors: [
        {
          name: "Shopify",
          description: "The world's leading SaaS commerce platform powering over 4 million merchants with storefront creation, payments, and logistics integrations.",
          differentiator: `Shopify provides the infrastructure layer but lacks AI intelligence. ${startupName} adds predictive demand forecasting and automated marketing personalisation on top, specifically tuned for ${country}'s market rhythms.`
        },
        {
          name: "Amazon",
          description: "Global e-commerce and cloud giant with a dominant marketplace, fulfilment network (FBA), and advertising ecosystem across 20+ countries.",
          differentiator: `Selling on Amazon means competing on its terms and fees. ${startupName} empowers ${targetAudience} to build owned-channel commerce with AI-driven customer retention — reducing dependency on marketplace commissions.`
        },
        {
          name: "Flipkart",
          description: "India's largest e-commerce marketplace owned by Walmart, specialising in electronics, fashion, and grocery with strong logistics coverage.",
          differentiator: `Flipkart is a distribution channel, not a merchant intelligence tool. ${startupName} gives sellers cross-channel sales analytics, localised demand signals, and AI pricing to win outside the Flipkart ecosystem.`
        },
        {
          name: "Meesho",
          description: "Social commerce platform enabling resellers in Tier 2 and 3 Indian cities to sell via WhatsApp, offering zero-commission marketplace access.",
          differentiator: `Meesho targets resellers with a low-margin model. ${startupName} serves ${targetAudience} building branded D2C businesses with margin optimisation, customer LTV modelling, and AI content generation.`
        }
      ]
    };
  }

  // ── AI / SaaS / Enterprise Software ──────────────────────────────────────
  if (/artificial intelligence|ai|saas|software|enterprise|b2b|automation|productivity/.test(ind)) {
    return {
      competitorAnalysis: `The AI and enterprise SaaS landscape is fiercely contested by global hyperscalers and specialist vertical-AI vendors. Key competitors include Salesforce (dominant CRM and enterprise AI platform), Microsoft 365 Copilot (AI-integrated productivity suite), HubSpot (inbound marketing and sales AI for SMBs), and Notion AI (AI-enhanced collaborative workspace). ${startupName} targets the gap between expensive enterprise AI and generic productivity tools with affordable, domain-specific automation for ${targetAudience}.`,
      competitors: [
        {
          name: "Salesforce",
          description: "The world's #1 CRM and enterprise AI platform (Einstein AI) serving Fortune 500 companies with sales, service, and marketing cloud suites.",
          differentiator: `Salesforce's complexity and six-figure implementation costs exclude ${targetAudience}. ${startupName} delivers comparable AI workflow intelligence at SMB-friendly pricing with a 30-minute onboarding.`
        },
        {
          name: "Microsoft 365 Copilot",
          description: "AI assistant embedded across Word, Excel, Teams, and Outlook, enabling natural-language task automation for enterprises on the Microsoft ecosystem.",
          differentiator: `Copilot is a horizontal productivity layer tied to Microsoft licensing. ${startupName} provides deep vertical-domain AI trained on ${ind}-specific data patterns that general-purpose LLMs cannot replicate.`
        },
        {
          name: "HubSpot",
          description: "Leading inbound marketing, CRM, and sales automation platform with AI features serving over 200,000 SMBs globally.",
          differentiator: `HubSpot excels at top-of-funnel marketing automation but lacks operational AI. ${startupName} extends AI intelligence into ${targetAudience}'s core business workflows, not just lead generation.`
        },
        {
          name: "Notion AI",
          description: "AI-powered collaborative workspace offering writing assistance, summarisation, and database management for teams and individuals.",
          differentiator: `Notion AI is a freeform knowledge tool. ${startupName} delivers structured, action-oriented AI workflows with industry-specific templates and measurable outcome tracking for ${targetAudience}.`
        }
      ]
    };
  }

  // ── Logistics / Supply Chain ──────────────────────────────────────────────
  if (/logistics|supply chain|shipping|freight|delivery|transport|warehouse/.test(ind)) {
    return {
      competitorAnalysis: `The logistics and supply-chain technology market is undergoing AI-led transformation. Key competitors include Delhivery (India's largest listed logistics company with AI route optimisation), Shiprocket (e-commerce shipping aggregator for Indian SMBs), FarEye (global last-mile delivery intelligence platform), and Locus (AI-powered dispatch and route planning platform). ${startupName} addresses persistent gaps in real-time visibility and predictive delay prevention that these incumbents have not fully solved for ${targetAudience}.`,
      competitors: [
        {
          name: "Delhivery",
          description: "India's largest publicly listed logistics company offering express parcel delivery, freight, cross-border, and supply chain services with AI route planning.",
          differentiator: `Delhivery serves high-volume shippers. ${startupName} gives ${targetAudience} carrier-agnostic AI logistics intelligence — optimising cost, speed, and reliability without locking into a single carrier network.`
        },
        {
          name: "Shiprocket",
          description: "India's leading e-commerce shipping aggregator enabling SMBs to compare rates across 17+ courier partners and track shipments in one dashboard.",
          differentiator: `Shiprocket is a rate-aggregation layer. ${startupName} adds predictive delay alerts, customer communication automation, and demand-forecasting integration that Shiprocket's passive tracking cannot offer.`
        },
        {
          name: "FarEye",
          description: "Global last-mile delivery management SaaS platform serving enterprises like DHL, Walmart, and Domino's with real-time tracking and delivery orchestration.",
          differentiator: `FarEye targets large enterprises. ${startupName} makes enterprise-grade logistics AI accessible to ${targetAudience} with no-code setup and pay-as-you-go pricing.`
        },
        {
          name: "Locus",
          description: "AI-powered dispatch and route optimisation platform used by enterprises for last-mile delivery planning, reducing logistics costs by up to 25%.",
          differentiator: `Locus requires complex integration and minimum volume thresholds. ${startupName} delivers instant AI route intelligence from day one, scaling with ${targetAudience} as their shipment volumes grow.`
        }
      ]
    };
  }

  // ── HR Tech / Recruitment ─────────────────────────────────────────────────
  if (/hr|human resource|recruitment|hiring|talent|payroll|workforce/.test(ind)) {
    return {
      competitorAnalysis: `The HR technology market is consolidating around AI-driven talent intelligence platforms. Key competitors include Darwinbox (India's fastest-growing HCM platform), greytHR (payroll and compliance SaaS popular with Indian SMBs), LinkedIn Talent Solutions (global professional network and recruiter tools), and Keka HR (modern HRMS for mid-market companies). ${startupName} differentiates with predictive attrition modelling and AI-driven culture-fit scoring capabilities absent in traditional HRMS platforms.`,
      competitors: [
        {
          name: "Darwinbox",
          description: "India's leading cloud HCM platform covering recruitment, payroll, performance management, and employee engagement for mid-to-large enterprises.",
          differentiator: `Darwinbox is built for enterprises with 500+ employees. ${startupName} serves ${targetAudience} with lightweight AI-powered HR workflows that activate in days without dedicated HRMS administrators.`
        },
        {
          name: "greytHR",
          description: "Payroll and HR compliance software used by 25,000+ Indian SMBs for salary processing, PF/ESI filing, and leave management.",
          differentiator: `greytHR automates compliance but provides no talent intelligence. ${startupName} adds predictive hiring analytics and engagement scoring on top of payroll data to reduce attrition for ${targetAudience}.`
        },
        {
          name: "LinkedIn Talent Solutions",
          description: "The world's largest professional network offering recruiter seat licenses, job postings, and talent insights backed by 900M+ member data.",
          differentiator: `LinkedIn Talent is powerful but expensive, and biased toward active job seekers. ${startupName} surfaces passive talent through AI behavioural signals and culture-fit algorithms, reducing hiring costs for ${targetAudience}.`
        },
        {
          name: "Keka HR",
          description: "Modern HRMS platform for mid-market Indian companies covering payroll, performance reviews, onboarding, and time-tracking in one interface.",
          differentiator: `Keka HR is a solid HRMS but lacks predictive AI. ${startupName} applies machine learning to Keka-style workforce data to flag retention risks and recommend compensation benchmarking in real time.`
        }
      ]
    };
  }

  // ── Real Estate / PropTech ────────────────────────────────────────────────
  if (/real estate|proptech|property|housing|mortgage|construction|realty/.test(ind)) {
    return {
      competitorAnalysis: `The PropTech sector in ${country} is seeing rapid digitisation of an historically offline industry. Key competitors include MagicBricks (India's largest property search portal), 99acres (leading real estate listings platform owned by Info Edge), NoBroker (India's first unicorn PropTech disrupting brokerage with direct buyer-seller connections), and Housing.com (AI-powered property search backed by REA Group). ${startupName} distinguishes itself by offering AI-driven property valuation engines and hyper-local demand forecasting unavailable on listings-first platforms.`,
      competitors: [
        {
          name: "MagicBricks",
          description: "India's largest property listings portal with 15M+ monthly visitors offering residential and commercial property search, valuation tools, and home loans.",
          differentiator: `MagicBricks monetises through listings ads without advising buyers. ${startupName} provides ${targetAudience} with AI-driven market timing intelligence and neighbourhood-level price trajectory forecasts for smarter decisions.`
        },
        {
          name: "99acres",
          description: "Leading Indian real estate portal owned by Info Edge (Naukri.com parent) covering property listings, rentals, and developer projects nationwide.",
          differentiator: `99acres is a passive search directory. ${startupName} proactively matches ${targetAudience} with properties using AI preference modelling and alerts before preferred inventory is listed publicly.`
        },
        {
          name: "NoBroker",
          description: "India's first PropTech unicorn that eliminates brokerage fees by directly connecting property owners with buyers and tenants through a tech platform.",
          differentiator: `NoBroker disrupts brokerage fees but still requires manual negotiation. ${startupName} layers AI deal-scoring, rent yield analysis, and legal risk flags to guide ${targetAudience} through the full transaction intelligently.`
        },
        {
          name: "Housing.com",
          description: "AI-powered property search platform backed by Australia's REA Group, offering verified listings, virtual tours, and mortgage calculators.",
          differentiator: `Housing.com's AI is limited to search relevance ranking. ${startupName} applies predictive analytics to model ROI, rental yield, and appreciation potential — turning property selection into a data-driven investment decision.`
        }
      ]
    };
  }

  // ── AgriTech / Agriculture ────────────────────────────────────────────────
  if (/agri|agriculture|farming|crop|food tech|agritech/.test(ind)) {
    return {
      competitorAnalysis: `The AgriTech space in ${country} is attracting significant investment to modernise one of its oldest industries. Key competitors include DeHaat (end-to-end agri services platform for Indian farmers), Ninjacart (B2B fresh produce supply chain platform), AgroStar (digital agri advisory and input marketplace), and Fasal (IoT-driven precision farming intelligence platform). ${startupName} competes by offering hyperlocal crop advisory powered by satellite imagery and soil health AI accessible via basic feature phones.`,
      competitors: [
        {
          name: "DeHaat",
          description: "End-to-end agri services platform offering input procurement, crop advisory, financing, and output market linkage to 1.8M+ farmers across India.",
          differentiator: `DeHaat's model requires physical service centre presence. ${startupName} delivers AI crop advisory and market intelligence directly to ${targetAudience}'s mobile device with zero physical infrastructure dependency.`
        },
        {
          name: "Ninjacart",
          description: "India's largest B2B agri supply chain startup connecting farmers directly with retailers and restaurants, eliminating 3-5 layers of intermediaries.",
          differentiator: `Ninjacart solves distribution; it doesn't help farmers grow better crops. ${startupName} uses satellite and IoT data to maximise yield before harvest, giving ${targetAudience} higher produce quality to command premium prices.`
        },
        {
          name: "AgroStar",
          description: "Digital agri-input marketplace and advisory platform providing farmers with crop protection products and expert agronomist consultations.",
          differentiator: `AgroStar's advisory is reactive (farmer asks, expert responds). ${startupName} proactively monitors crop health via satellite and sends AI-generated alerts before pest or weather damage becomes visible.`
        },
        {
          name: "Fasal",
          description: "Precision farming IoT platform using in-field sensors, weather data, and AI models to help farmers optimise irrigation, fertilisation, and harvest timing.",
          differentiator: `Fasal requires hardware sensor installation. ${startupName} achieves comparable precision using satellite imagery and public weather APIs, making AI farming intelligence accessible to ${targetAudience} without capital investment.`
        }
      ]
    };
  }

  // ── Travel / Hospitality ──────────────────────────────────────────────────
  if (/travel|tourism|hospitality|hotel|booking|airline|vacation/.test(ind)) {
    return {
      competitorAnalysis: `The travel and hospitality tech market in ${country} is driven by online aggregators and experience platforms. Key competitors include MakeMyTrip (India's dominant online travel aggregator), OYO Rooms (budget hospitality chain and technology platform), Airbnb (global peer-to-peer accommodation marketplace), and Cleartrip (online travel platform owned by Flipkart). ${startupName} differentiates through AI trip-personalisation and real-time dynamic pricing for independent hospitality operators that large OTAs cannot offer.`,
      competitors: [
        {
          name: "MakeMyTrip",
          description: "India's largest online travel platform with 60M+ users covering flights, hotels, holidays, trains, and bus bookings with AI-powered recommendations.",
          differentiator: `MakeMyTrip optimises for volume and commissions. ${startupName} empowers ${targetAudience} with AI-driven demand forecasting and guest personalisation to maximise direct bookings and revenue per available room.`
        },
        {
          name: "OYO Rooms",
          description: "Global budget hospitality chain that franchises independent hotels and homestays with technology-driven operations management and dynamic pricing.",
          differentiator: `OYO requires revenue sharing and brand dilution. ${startupName} delivers OYO-level technology intelligence — dynamic pricing, guest analytics, and channel management — while letting ${targetAudience} retain full brand and revenue ownership.`
        },
        {
          name: "Airbnb",
          description: "World's largest peer-to-peer accommodation marketplace with 7M+ listings in 220+ countries, connecting travellers with unique local stays.",
          differentiator: `Airbnb is a marketplace dependent on its platform traffic. ${startupName} helps ${targetAudience} diversify booking channels with AI guest scoring, review intelligence, and direct-booking website tools independent of Airbnb's algorithm.`
        },
        {
          name: "Cleartrip",
          description: "Online travel platform acquired by Flipkart, offering flight, hotel, and activity bookings with a focus on seamless UX and Flipkart loyalty integration.",
          differentiator: `Cleartrip serves the traveller, not the operator. ${startupName} sits on the supply side, giving ${targetAudience} the operational AI tools to compete with larger chains on service quality and pricing intelligence.`
        }
      ]
    };
  }

  // ── Default fallback for unrecognised industries ───────────────────────────
  const ind0 = industry || "Technology";
  return {
    competitorAnalysis: `The ${ind0} competitive landscape in ${country} includes established global platforms and agile regional challengers. Key players are deploying significant resources to capture market share from ${targetAudience}. ${startupName} differentiates through AI-driven product intelligence, purpose-built vertical depth, and localised pricing that generic horizontal platforms cannot replicate.`,
    competitors: [
      {
        name: "Salesforce",
        description: "Global CRM and enterprise cloud platform used by 150,000+ businesses for sales, service, marketing, and AI automation workflows.",
        differentiator: `Salesforce's enterprise complexity and cost exclude ${targetAudience}. ${startupName} delivers comparable intelligence at SMB-appropriate pricing with industry-specific templates and instant activation.`
      },
      {
        name: "Microsoft Azure AI",
        description: "Microsoft's cloud AI platform offering cognitive services, ML model deployment, and AI-integrated productivity tools embedded across Office 365.",
        differentiator: `Azure AI requires developer integration effort and cloud expertise. ${startupName} packages AI capabilities into a no-code interface purpose-built for ${targetAudience}'s workflow requirements.`
      },
      {
        name: "Zoho One",
        description: "All-in-one business operating system from Zoho covering 50+ apps including CRM, HR, finance, and collaboration for SMBs across Asia-Pacific.",
        differentiator: `Zoho One is a broad horizontal platform. ${startupName} delivers focused, AI-powered vertical intelligence for ${ind0} use cases, removing the feature-overload and setup complexity that burdens ${targetAudience}.`
      },
      {
        name: "HubSpot",
        description: "Leading inbound marketing, sales, and CRM platform serving 200,000+ businesses globally with AI-enhanced content, email, and pipeline tools.",
        differentiator: `HubSpot excels at marketing automation but lacks operational domain depth. ${startupName} extends AI into the core ${ind0} workflows that matter most to ${targetAudience}.`
      }
    ]
  };
};

/**
 * Returns highly detailed, customized mock analysis based on user inputs.
 */
const getMockAnalysis = (data) => {
  const { startupName, description, industry, country, budget, targetAudience, businessStage } = data;
  const budgetNum = Number(budget) || 10000;
  
  return {
    executiveSummary: `${startupName} is an innovative and highly disruptive solution targeting the ${industry} sector in ${country}. By directly addressing the key pain points of ${targetAudience}, the platform aims to bridge critical inefficiencies in current workflows. Currently at the ${businessStage} phase, ${startupName} leverages a digital-first approach to establish a defensible market presence. Supported by a strategic budget of $${budgetNum.toLocaleString()}, this venture stands out with a compelling value proposition that prioritizes automation, transparency, and scalable infrastructure.`,
    
    marketAnalysis: `The ${industry} industry in ${country} is poised for substantial growth, driven by accelerating digital adoption and regulatory shifts favoring modernization. Recent market research estimates the local addressable market (TAM) at approximately $150M, with a strong compound annual growth rate (CAGR) of 9.4% expected over the next 5 years. Main drivers include consumer demand for instant-access services and business automation. Entering the market during the ${businessStage} phase positions ${startupName} to capture early market share before legacy players can refactor their technical architectures.`,
    
    targetAudienceAnalysis: `The primary target audience is centered on ${targetAudience}. This segment is characterized by high expectations for user experience, mobile-first preferences, and a clear budget threshold. The primary pain points they experience include: 1) high costs of custom development or traditional solutions, 2) fragmented, multi-step workflows, and 3) lack of intelligent data insights. ${startupName} addresses these by delivering a unified interface that automates routine tasks, reducing average workflow duration by up to 40%.`,
    
    businessModel: `${startupName} operates on a multi-sided value proposition. For users, we offer automated matching, data analytics, and workflow orchestration. For partners, we provide standardized APIs and access to high-value audience segments. Key activities are focused on software engineering, security hardening, and digital marketing. Key partners include cloud hosting providers, compliance processors, and industry-specific software providers.`,
    
    revenueModel: `Our primary monetization strategy centers around a software-as-a-service (SaaS) subscription model. We will implement three distinct tiers: 1) a basic tier for entry-level users, 2) a professional tier for advanced power users, and 3) custom enterprise agreements for high-volume transactions. Secondary revenue streams will include API transactional licensing fees and value-added data analytics add-ons. Based on the budget of $${budgetNum.toLocaleString()}, we target cash-flow neutrality within 12-14 months of launching our public MVP.`,
    
    swot: {
      strengths: [
        `Highly customized product functionality tailored explicitly to the needs of ${targetAudience}.`,
        `Low operating overhead due to serverless deployment and scalable SaaS architecture.`,
        `Fast-moving development cycle enabling rapid response to customer feedback.`,
        `Agile pricing structure offering superior value compared to legacy providers in ${industry}.`
      ],
      weaknesses: [
        `Low initial brand visibility and awareness in a competitive ${country} market.`,
        `Dependencies on third-party cloud infrastructure and integration APIs.`,
        `Resource constraints typical of the early ${businessStage} business stage.`,
        `Limited initial historical data to train platform recommendation engines.`
      ],
      opportunities: [
        `Rapidly expanding market demand for modern ${industry} solutions in ${country}.`,
        `Strategic integrations with regional business tools to build a sticky ecosystem.`,
        `Geographic expansion into neighboring countries experiencing similar industry gaps.`,
        `Potential to upsell advanced analytics and custom automation tools to early adopters.`
      ],
      threats: [
        `Aggressive customer acquisition campaigns by established legacy competitors.`,
        `Tightening data residency and compliance regulations in ${country}.`,
        `Fierce competition for senior software engineering and AI talent.`,
        `Macroeconomic changes impacting the discretionary spending budget of ${targetAudience}.`
      ]
    },
    
    financialProjection: `Utilizing the starting budget of $${budgetNum.toLocaleString()}, funds are structured as: 45% for software engineering and UX design, 30% for targeted digital marketing, 15% for operational compliance/hosting, and 10% reserved as runway. Year 1 goals are to onboard 1,500 active users, aiming for a monthly recurring revenue (MRR) of $12,000. By Year 2, we project a 3x growth in customer base, achieving break-even. Year 3 projections forecast a net profit margin of 28% with a highly optimized cost of customer acquisition (CAC).`,

    ...getMockCompetitors(startupName, industry, country, targetAudience),

    risks: [
      `User Adoption Friction: Users may resist changing their legacy spreadsheet-based or paper-based systems.`,
      `Funding / Runway Risk: Exhausting the $${budgetNum.toLocaleString()} budget before achieving significant subscriber traction.`,
      `Technical Security: Ensuring strict protection of user business plans and financial projections.`,
      `Compliance Risk: Navigating evolving security regulations in ${country}.`
    ],

    growthOpportunities: [
      `Introduce predictive AI forecasting models to give users actionable recommendations.`,
      `Build a partner ecosystem to integrate third-party business services directly.`,
      `Develop specialized mobile clients (iOS & Android) to improve engagement.`,
      `Offer white-label software solutions for mid-market consultancy agencies.`
    ]
  };
};

module.exports = { generateAnalysis, getGenAI };
