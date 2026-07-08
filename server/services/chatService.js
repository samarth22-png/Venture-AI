const { getGenAI } = require("./geminiService");
const Startup = require("../models/Startup");
const Chat = require("../models/Chat");

// Maximum number of previous messages to include in the Gemini prompt (token optimization)
const MAX_HISTORY_MESSAGES = 20;

/**
 * Sends prompt to Gemini with full startup context and chat history,
 * saves user and AI messages to the database, and returns the response.
 *
 * @param {string} startupId - ID of the startup
 * @param {string} userId - ID of the user
 * @param {string} messageContent - Current user query message
 * @returns {Promise<Object>} The updated chat metadata and response message
 */
const sendMessage = async (startupId, userId, messageContent) => {
  // 1. Validate message content length limit
  const cleanMessage = messageContent.trim();
  if (cleanMessage.length > 10000) {
    throw new Error("Message content exceeds maximum allowed length of 10000 characters.");
  }

  // 2. Load startup details from MongoDB
  const startup = await Startup.findOne({ _id: startupId, userId }).lean();
  if (!startup) {
    throw new Error("Startup not found or unauthorized");
  }

  // 2. Load previous conversation history for prompt context
  const chat = await Chat.findOne({ startupId, userId }).lean();

  // 3. Build contextual prompt
  const genAI = getGenAI();
  let assistantContent = "";

  if (!genAI && process.env.NODE_ENV !== "test" && process.env.NODE_ENV !== "development") {
    throw new Error("Gemini API key is not configured. Live AI advisor is unavailable.");
  }

  if (!genAI) {
    console.warn("⚠️ GEMINI_API_KEY is not configured or has placeholder value. Using mock startup advisor response.");
    // Simulate API network latency
    await new Promise((resolve) => setTimeout(resolve, 1500));
    let mockResponse = generateMockAdvisorResponse(startup, cleanMessage);
    let followUps = "";
    const q = cleanMessage.toLowerCase();
    if (q.includes("market") || q.includes("marketing") || q.includes("promote") || q.includes("acquire")) {
      followUps = "\n\n[FOLLOWUPS]: How do we track CAC? | What social platforms are best for office workers? | How can we get cheap customer testimonials?";
    } else if (q.includes("jaipur") || q.includes("delhi") || q.includes("location") || q.includes("launch") || q.includes("where")) {
      followUps = "\n\n[FOLLOWUPS]: When should we expand to Delhi? | How do we recruit engineers in Jaipur? | What tax incentives exist for startups in Rajasthan?";
    } else if (q.includes("pricing") || q.includes("price") || q.includes("monetize") || q.includes("charge")) {
      followUps = "\n\n[FOLLOWUPS]: How do we test starter tier pricing? | What custom features belong in enterprise? | Should we offer a free trial or freemium?";
    } else if (q.includes("competitor") || q.includes("compete") || q.includes("rival") || q.includes("threat")) {
      followUps = "\n\n[FOLLOWUPS]: How do we prevent mimicry? | What is our direct technical moat? | How should we frame our pricing against legacy systems?";
    } else if (q.includes("cost") || q.includes("reduce") || q.includes("save") || q.includes("expense")) {
      followUps = "\n\n[FOLLOWUPS]: What AWS services fit serverless best? | How do we draft freelance contracts? | What low-code support tools should we use?";
    } else if (q.includes("mvp") || q.includes("minimum viable") || q.includes("feature") || q.includes("launch first")) {
      followUps = "\n\n[FOLLOWUPS]: What is a Concierge MVP example? | How do we choose the single core loop? | What metrics should we monitor post-launch?";
    } else {
      followUps = "\n\n[FOLLOWUPS]: How do we onboarding our first 100 users? | What compliance checks are required? | Can you review our growth strategy?";
    }
    assistantContent = mockResponse + followUps;
  } else {
    try {
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      // Construct startup context string
      const startupContext = `
Startup General Info:
- Name: ${startup.startupName}
- Industry: ${startup.industry}
- Location/Country: ${startup.country}
- Target Audience: ${startup.targetAudience}
- Business Stage: ${startup.businessStage}
- Budget: $${Number(startup.budget).toLocaleString()}
- Description: ${startup.description}

Previously Generated AI Analysis Report:
- Executive Summary: ${startup.analysis.executiveSummary}
- Market Analysis: ${startup.analysis.marketAnalysis}
- Target Audience Analysis: ${startup.analysis.targetAudienceAnalysis}
- Business Model: ${startup.analysis.businessModel}
- Revenue Model: ${startup.analysis.revenueModel}
- SWOT Strengths: ${startup.analysis.swot.strengths.join(", ")}
- SWOT Weaknesses: ${startup.analysis.swot.weaknesses.join(", ")}
- SWOT Opportunities: ${startup.analysis.swot.opportunities.join(", ")}
- SWOT Threats: ${startup.analysis.swot.threats.join(", ")}
- Financial Projection: ${startup.analysis.financialProjection}
- Competitor Analysis: ${startup.analysis.competitorAnalysis}
- Key Risks: ${startup.analysis.risks.join(", ")}
- Growth Opportunities: ${startup.analysis.growthOpportunities.join(", ")}
`;

      // Get chat history, limited to recent messages
      const recentHistory = chat ? chat.messages.slice(-MAX_HISTORY_MESSAGES) : [];
      let historyText = "";
      if (recentHistory.length > 0) {
        historyText = recentHistory
          .map((msg) => `${msg.role === "user" ? "Founder" : "Advisor"}: ${msg.content}`)
          .join("\n\n");
      } else {
        historyText = "No previous messages in this conversation.";
      }

      const prompt = `You are a highly experienced startup consultant and venture advisor.
Your client is the founder of the startup described below.
Your objective is to provide actionable, contextual, and strategic advice based on the startup's details, budget, stage, and previous AI analysis.

CRITICAL INSTRUCTIONS:
1. Do NOT generate another business report.
2. Directly answer the user's question with specific, contextual, and practical guidance.
3. Keep your tone professional, encouraging, analytical, and highly tailored to their industry and target audience.
4. Keep answers clean, readable, and formatted with markdown bullet points if necessary.
5. You MUST append exactly 3 context-specific follow-up questions that the founder might ask you next at the very end of your response, starting on a new line and prefixed with '[FOLLOWUPS]: ' and separated by ' | '. Example:
[FOLLOWUPS]: How do we estimate the CAC? | What regulations apply here? | What is our moat?

[STARTUP CONTEXT INFORMATION]
${startupContext}

[PREVIOUS CONVERSATION HISTORY]
${historyText}

[CURRENT USER QUESTION]
Founder: ${messageContent}

Advisor Response:`;

      const result = await model.generateContent(prompt);
      assistantContent = result.response.text();
      if (!assistantContent || !assistantContent.trim()) {
        throw new Error("Gemini API returned an empty response.");
      }
    } catch (error) {
      console.error("❌ Gemini API Error in Chat Service:", error.message);
      throw new Error(`Gemini API call failed: ${error.message}`);
    }
  }

  // 4. Save both user and assistant responses to conversation history atomically
  let updatedChat;
  const updateQuery = {
    $push: {
      messages: {
        $each: [
          { role: "user", content: cleanMessage, timestamp: new Date() },
          { role: "assistant", content: assistantContent, timestamp: new Date() }
        ]
      }
    }
  };

  try {
    updatedChat = await Chat.findOneAndUpdate(
      { startupId, userId },
      updateQuery,
      { new: true, upsert: true }
    );
  } catch (err) {
    if (err.code === 11000) {
      updatedChat = await Chat.findOneAndUpdate(
        { startupId, userId },
        updateQuery,
        { new: true, upsert: true }
      );
    } else {
      throw err;
    }
  }

  // 5. Return the updated chat session details
  return {
    chatId: updatedChat._id,
    message: updatedChat.messages[updatedChat.messages.length - 1],
  };
};

/**
 * Returns customized mock consultant advice when Gemini API is unconfigured.
 */
const generateMockAdvisorResponse = (startup, query) => {
  const q = query.toLowerCase();
  const name = startup.startupName;
  const audience = startup.targetAudience;
  const budget = Number(startup.budget).toLocaleString();
  const stage = startup.businessStage;
  const industry = startup.industry;

  if ((q.includes("market") && !q.includes("marketplace")) || q.includes("marketing") || q.includes("promote") || q.includes("acquire") || q.includes("go-to-market") || q.includes("gtm") || q.includes("entry") || q.includes("vietnam") || q.includes("indonesia")) {
    return `For marketing **${name}** in the **${industry}** sector, your focus must align with your target audience: **${audience}**. Since your stage is **${stage}** and your budget is **$${budget}**, a high-cost advertising campaign is not viable. Here is a contextual go-to-market strategy:

1. **Leverage SWOT Strengths**: Double-down on your primary strength: *"${startup.analysis.swot.strengths[0] || 'Direct customer alignment'}"*. Make this the core message of your outreach.
2. **Organic Social & Content Hook**: Build short-form case studies or videos targeting the pain points of ${audience}. Since they face these issues daily, demonstrating a working solution generates high engagement.
3. **Niche Communities**: Do not pitch directly. Engage in forums (Reddit, Discord, or LinkedIn groups) where your target customers discuss industry problems. Present ${name} as a helpful resource, not a sales pitch.
4. **Referral Flywheel**: Set up a simple sharing mechanism. Offer early adopters early access or priority features for inviting three others from their network.`;
  }

  if (q.includes("jaipur") || q.includes("delhi") || q.includes("location") || q.includes("where")) {
    return `Choosing between **Jaipur** and **Delhi** for launching **${name}** is a strategic decision that depends heavily on your budget of **$${budget}** and business stage (**${stage}**):

- **Jaipur (Low-Cost / High-Validation)**:
  - *Runway*: Ideal for conserving your budget. Office spaces, local engineering talent, and operational expenses are 40-50% lower than Delhi.
  - *Testing*: If your MVP requires testing in a dense urban environment with a tech-savvy but cost-conscious customer base, Jaipur is a perfect sandbox.
- **Delhi (High-Scale / High-Competition)**:
  - *Market size & Capital*: Provides immediate access to a massive client base and Delhi-NCR's robust venture capital networks.
  - *Talent*: Abundant access to highly skilled product teams, though recruitment costs are premium.

**Advisor's Recommendation**: Since you are at the **${stage}** stage, launch your MVP pilot in Jaipur to validate product-market fit with a low burn rate. Once you achieve traction and show repeatable metrics, use your remaining capital to scale operations into Delhi.`;
  }

  if (q.includes("pricing") || q.includes("price") || q.includes("monetize") || q.includes("charge")) {
    return `For **${name}**, your primary revenue model is outlined as: *"${startup.analysis.revenueModel}"*. 

To package this effectively for **${audience}**, consider the following pricing strategy:
1. **Value-Based Pricing over Cost-Plus**: Do not base your price on development cost. Base it on the hours of manual labor or losses you prevent for ${audience}.
2. **Three-Tier SaaS Matrix**:
   - *Starter*: A low-friction entry point (e.g., free tier or $9/mo) with basic features to get them hooked.
   - *Professional (Recommended)*: The full suite containing your key advantage: *"${startup.analysis.swot.strengths[0] || 'Premium Automation'}"*, priced around what a typical mid-sized user can approve without corporate procurement.
   - *Enterprise*: Customized pricing with premium service-level agreements and custom integrations.
3. **Pilot Discounts**: Offer the first 50 customers a "founder-collaborator" discount (e.g., 50% off for life) in exchange for deep weekly feedback and a testimonial. This helps you build proof-of-concept fast.`;
  }

  if (q.includes("competitor") || q.includes("compete") || q.includes("rival") || q.includes("threat") || q.includes("moat") || q.includes("defensible") || q.includes("utility") || q.includes("replicate") || q.includes("competitive")) {
    return `Looking at competitors in the **${industry}** space, your analysis identifies: *"${startup.analysis.competitorAnalysis}"*. 

To differentiate **${name}** from legacy players and large global brands:
1. **Move Faster**: Large companies take months to deploy updates. You can ship features in days based on direct Slack/WhatsApp feedback from your users.
2. **Solve the Niche**: Legacy systems try to be everything to everyone. Focus strictly on ${audience}. By ignoring other groups, you can build a workflow that is 10x simpler and more direct.
3. **Neutralize Threats**: Address the risk of competitor mimicry by building proprietary data loops or establishing direct integrations with client software, making **${name}** too sticky to replace easily.`;
  }

  if (q.includes("unit economics") || q.includes("cac") || q.includes("ltv") || q.includes("lifetime value") || q.includes("acquisition cost") || q.includes("customer acquisition")) {
    return `Unit economics are the foundation of **${name}**'s fundraising story. Here is how to frame and improve them:

**Key Metrics to Track:**
| Metric | Definition | Target for ${industry} |
|---|---|---|
| **CAC** (Customer Acquisition Cost) | Total sales + marketing spend ÷ new customers acquired | < $50 per household at pilot scale |
| **LTV** (Lifetime Value) | Avg. monthly revenue per customer × avg. retention months | > 3× CAC minimum |
| **LTV:CAC Ratio** | Health indicator of your growth model | ≥ 3:1 for CleanTech at Seed |
| **Payback Period** | Months to recover CAC from gross margin | < 18 months |
| **Gross Margin per kWh Traded** | Revenue − direct cost per kWh | Target 20–35% |

**How to Improve CAC for ${name}:**
1. **Community-Led Distribution**: Partner with NGOs and cooperatives to onboard entire villages at once. This reduces per-household CAC to near zero compared to direct outreach.
2. **Word-of-Mouth Virality**: Design your energy savings dashboard to be shareable — when households see their cost savings, they naturally recruit neighbors.
3. **B2B Anchor Deals**: Land one industrial solar farm or municipality as an anchor client. They bring 100+ household connections simultaneously, collapsing your CAC.

**Advisor's Note**: At your current stage (**${stage}**, **$${budget}**), you have not yet spent on formal marketing. Track every conversion source meticulously from day one so that by the time you raise your Seed, you can show investors a clear CAC trajectory improving over time.`;
  }

  if (q.includes("blockchain") || q.includes("smart contract") || q.includes("ethereum") || q.includes("solana") || q.includes("hyperledger") || q.includes("database") || q.includes("architecture") || q.includes("layer") || q.includes("chain")) {
    return `Great technical question for **${name}**. Choosing the right technology stack at the **${stage}** phase has long-term implications for cost, speed, and developer adoption.

**Blockchain vs. Traditional Database:**
- For micro-transactions in the energy trading space, a **private or consortium blockchain** (e.g., Hyperledger Fabric or Polygon PoS) offers the best tradeoff: lower gas fees than Ethereum mainnet, faster settlement finality, and a permissioned environment suited to regulatory requirements in ${startup.country}.
- A **traditional database with smart-contract settlement** (e.g., PostgreSQL + Ethereum Layer 2 for settlement only) is a viable hybrid. This reduces on-chain gas costs by 90%+ while maintaining auditability for energy certificates.
- **Solana** offers high throughput (65,000 TPS) at near-zero fees but has a smaller developer ecosystem and higher complexity for compliance audits.

**Advisor Recommendation for ${name}:**
At the **${stage}** stage with **$${budget}**, start with a **centralized backend** (Node.js + PostgreSQL) with a pluggable settlement layer using a testnet smart contract. This preserves optionality — you can decentralize the settlement layer once you have product-market fit without rewriting your core platform.`;
  }

  if ((q.includes("cost") || q.includes("reduce") || q.includes("save") || q.includes("expense")) && !q.includes("ethereum") && !q.includes("solana") && !q.includes("hyperledger") && !q.includes("chain") && !q.includes("layer") && !q.includes("blockchain")) {
    return `Managing your budget of **$${budget}** is critical at the **${stage}** phase. To optimize your runway and avoid cash exhaustion:
1. **Serverless Infrastructure**: Avoid hosting configurations with high fixed monthly minimums. Use AWS, GCP, or Vercel serverless free tiers which scale dynamically with traffic.
2. **Contractors over Full-Time**: Do not hire full-time developers or marketers. Use specialized contractors on platforms like Upwork or local freelancer boards. Only hire full-time once you have recurring revenue.
3. **No-Code / Low-Code Tools**: For internal workflows, customer support, and onboarding, use off-the-shelf tools instead of building custom software. Save engineering hours exclusively for your core proprietary value proposition.`;
  }

  if (q.includes("fund") || q.includes("raise") || q.includes("investor") || q.includes("seed") || q.includes("capital") || q.includes("round") || q.includes("allocat")) {
    return `Fundraising strategy for **${name}** at the **${stage}** phase with a budget of **$${budget}** requires careful capital allocation before approaching investors.

**Recommended Budget Allocation ($${budget}):**
| Category | Allocation | Purpose |
|---|---|---|
| Technology Build | 45% (~$${Math.round(Number(startup.budget) * 0.45).toLocaleString()}) | MVP platform, smart contract development, dashboard |
| BD & Partnerships | 25% (~$${Math.round(Number(startup.budget) * 0.25).toLocaleString()}) | Pilot community outreach, distribution agreements |
| Legal & Compliance | 15% (~$${Math.round(Number(startup.budget) * 0.15).toLocaleString()}) | Regulatory filings, energy trading licenses |
| Operating Runway | 15% (~$${Math.round(Number(startup.budget) * 0.15).toLocaleString()}) | Salaries, server costs, admin |

**When to Raise a Seed Round:**
Target your Seed raise (typically $500K–$2M for ${industry}) once you can demonstrate: (1) a working pilot with ≥50 households actively trading energy, (2) a clear regulatory pathway approved by a local authority, and (3) measurable unit economics (cost per kWh traded, platform uptime, NPS score). Most Southeast Asia CleanTech investors (e.g., Golden Gate Ventures, Wavemaker Partners) require these milestones before committing at Seed.`;
  }

  if ((q.includes("regulat") || q.includes("compliance") || q.includes("license") || q.includes("permit") || q.includes("legal") || q.includes("policy") || q.includes("government")) && !q.includes("capital") && !q.includes("allocat") && !q.includes("seed")) {
    return `Regulatory risk is one of the most critical barriers in the **${industry}** sector for **${name}**. Here is a structured breakdown:

**Key Regulatory Risks:**
1. **Energy Trading Licenses**: Most Southeast Asian markets require a specific energy trading or reseller license. In Singapore, the Energy Market Authority (EMA) regulates all third-party electricity retailers. In Vietnam, the Ministry of Industry and Trade (MOIT) oversees grid access and trading rights.
2. **Blockchain & Token Compliance**: If your platform issues energy tokens, they may be classified as securities under MAS (Monetary Authority of Singapore) regulations. Engage a legal advisor early to determine if your token model falls under the MAS Payment Services Act.
3. **Data Privacy**: Energy consumption data is classified as sensitive personal data. Ensure your platform complies with Singapore's Personal Data Protection Act (PDPA) and Vietnam's Decree 13/2023 on personal data protection.

**Recommended Actions for ${name}:**
- Hire a regulatory consultant in ${startup.country} before launching your pilot.
- Structure your initial pilot as a B2B contract between property owners — this often bypasses retail energy trading regulations while you build your compliance framework.
- Join local CleanTech regulatory sandbox programs offered by governments in Singapore and Indonesia to test your model under reduced compliance obligations.`;
  }

  if (q.includes("mvp") || q.includes("minimum viable") || q.includes("feature") || q.includes("launch first")) {
    return `For the MVP of **${name}**, you must define your "Minimum Awesome Product" – the absolute smallest set of features that can solve a customer's problem.

Given your stage (**${stage}**), here is how to scope your launch:
1. **The Single Core Loop**: Your business model is: *"${startup.analysis.businessModel}"*. Focus 100% on the core action that delivers this value. If it's a matchmaking service, build the matchmaker. Do not waste time building complex settings, dark mode switches, or detailed analytics.
2. **Manual Execution ("Concierge MVP")**: Do not automate everything. If a feature is hard to build, do it manually behind the scenes. As long as the customer gets the result, it doesn't matter if it was done by code or by you typing in a spreadsheet.
3. **Feedback Mechanism**: Embed a direct chat widget (like Crisp or Intercom) inside the product, allowing users to message you directly. This is your primary metric in the early days.`;
  }

  if (q.includes("hire") || q.includes("team") || q.includes("co-founder") || q.includes("talent") || q.includes("staff") || q.includes("recruit") || q.includes("role") || q.includes("engineer")) {
    return `Building the right team is the single highest-leverage investment you can make at the **${stage}** stage for **${name}**.

**First 5 Key Hires (12-Month Roadmap):**
1. **Full-Stack Engineer (Blockchain)** — Your most critical hire. Needs experience with Node.js/Python and either Solidity, Hyperledger, or Polygon. This person will architect the core trading engine.
2. **Energy Domain Expert / Operations Lead** — Ideally from the utility or solar industry in ${startup.country}. Their network directly opens doors to pilot partnerships with industrial solar farm operators.
3. **Business Development Manager (SEA)** — Multilingual (English + Vietnamese/Bahasa) sales professional with existing relationships in the rural electrification or renewable energy NGO sector.
4. **Regulatory & Legal Advisor (Part-Time/Contract)** — A consultant who specializes in energy trading regulations in Singapore/Vietnam. Do not hire full-time at this stage.
5. **Data Engineer / ML Lead** — Responsible for the AI-powered demand forecasting and energy pricing optimization engine — **${name}**'s core AI differentiator.

**Hiring Strategy:** Use equity-heavy packages for hires 1-3, and consider partnering with a local university (NUS, NTU) for a research attachment with hires 4-5 to reduce burn.`;
  }

  if (q.includes("pilot") || q.includes("metric") || q.includes("kpi") || q.includes("measure") || q.includes("village") || q.includes("household") || q.includes("trial") || q.includes("6-month") || q.includes("success")) {
    return `A well-designed 6-month pilot is your most powerful tool to validate **${name}**'s core thesis and unlock Seed funding. Here is a structured pilot framework:

**Phase 1 — Setup (Month 1–2):**
- Partner with a local NGO or rural energy cooperative to identify a pilot village with 500 households in Indonesia.
- Install 20–30 rooftop solar + battery nodes at early-adopter homes (subsidized or loaned hardware).
- Deploy a simplified web/SMS-based trading interface (no app required — USSD or WhatsApp-based works best for rural users).

**Phase 2 — Operation (Month 3–5):**
- Run live peer-to-peer trades. Each transaction is logged on-chain for auditability.
- Collect weekly household energy usage, cost savings vs. diesel generator baseline, and platform uptime data.

**Phase 3 — Analysis & Reporting (Month 6):**
- Compile a pilot impact report for investors and regulators.

**Key Success Metrics (KPIs) for ${name}:**
| Metric | Target |
|---|---|
| Households actively trading | ≥ 150 / 500 (30%) |
| Avg. cost saving per household | ≥ 20% vs. diesel baseline |
| Platform uptime | ≥ 99% |
| Carbon offset (kg CO₂) | Track & certify monthly |
| Net Promoter Score (NPS) | ≥ 60 |
| Revenue per kWh traded | Positive margin achieved |`;  }

  return `Thank you for sharing that question about **${name}**. 

Considering your budget of **$${budget}**, business stage of **${stage}**, and target market (**${startup.country}**), here is my strategic advice:
- Focus on addressing your key risk: *"${startup.analysis.risks[0] || 'User adoption friction'}"*. Any feature or strategy you build must minimize friction for **${audience}**.
- Utilize your growth opportunity: *"${startup.analysis.growthOpportunities[0] || 'Strategic integrations'}"* to scale customer acquisition without high marketing expenditures.
- Before committing to a specific decision, ask: *Does this directly get us closer to our first 100 paying customers?* If not, defer it and focus on customer feedback.

Let me know if you would like me to dive deeper into any specific aspect of your business model or competitor defense.`;
};

/**
 * Streams the generative response from Gemini via SSE and returns the final saved messages metadata.
 *
 * @param {string} startupId
 * @param {string} userId
 * @param {string} messageContent
 * @param {Function} onChunkCallback - callback with { text }
 * @returns {Promise<Object>} The updated chat metadata
 */
const streamMessage = async (startupId, userId, messageContent, onChunkCallback) => {
  // 1. Validate message content length limit
  const cleanMessage = messageContent.trim();
  if (cleanMessage.length > 10000) {
    throw new Error("Message content exceeds maximum allowed length of 10000 characters.");
  }

  // 2. Load startup details
  const startup = await Startup.findOne({ _id: startupId, userId }).lean();
  if (!startup) {
    throw new Error("Startup not found or unauthorized");
  }

  // 2. Load previous conversation history for prompt context
  const chat = await Chat.findOne({ startupId, userId }).lean();

  let assistantContent = "";
  const genAI = getGenAI();

  if (!genAI && process.env.NODE_ENV !== "test" && process.env.NODE_ENV !== "development") {
    throw new Error("Gemini API key is not configured. Live AI advisor is unavailable.");
  }

  // 3. Construct startup context string
  const startupContext = `
Startup General Info:
- Name: ${startup.startupName}
- Industry: ${startup.industry}
- Location/Country: ${startup.country}
- Target Audience: ${startup.targetAudience}
- Business Stage: ${startup.businessStage}
- Budget: $${Number(startup.budget).toLocaleString()}
- Description: ${startup.description}

Previously Generated AI Analysis Report:
- Executive Summary: ${startup.analysis.executiveSummary}
- Market Analysis: ${startup.analysis.marketAnalysis}
- Target Audience Analysis: ${startup.analysis.targetAudienceAnalysis}
- Business Model: ${startup.analysis.businessModel}
- Revenue Model: ${startup.analysis.revenueModel}
- SWOT Strengths: ${startup.analysis.swot.strengths.join(", ")}
- SWOT Weaknesses: ${startup.analysis.swot.weaknesses.join(", ")}
- SWOT Opportunities: ${startup.analysis.swot.opportunities.join(", ")}
- SWOT Threats: ${startup.analysis.swot.threats.join(", ")}
- Financial Projection: ${startup.analysis.financialProjection}
- Competitor Analysis: ${startup.analysis.competitorAnalysis}
- Key Risks: ${startup.analysis.risks.join(", ")}
- Growth Opportunities: ${startup.analysis.growthOpportunities.join(", ")}
`;

  // Get chat history, limited to recent messages
  const recentHistory = chat ? chat.messages.slice(-MAX_HISTORY_MESSAGES) : [];
  let historyText = "";
  if (recentHistory.length > 0) {
    historyText = recentHistory
      .map((msg) => `${msg.role === "user" ? "Founder" : "Advisor"}: ${msg.content}`)
      .join("\n\n");
  } else {
    historyText = "No previous messages in this conversation.";
  }

  const prompt = `You are a highly experienced startup consultant and venture advisor.
Your client is the founder of the startup described below.
Your objective is to provide actionable, contextual, and strategic advice based on the startup's details, budget, stage, and previous AI analysis.

CRITICAL INSTRUCTIONS:
1. Do NOT generate another business report.
2. Directly answer the user's question with specific, contextual, and practical guidance.
3. Keep your tone professional, encouraging, analytical, and highly tailored to their industry and target audience.
4. Keep answers clean, readable, and formatted with markdown bullet points if necessary.
5. You MUST append exactly 3 context-specific follow-up questions that the founder might ask you next at the very end of your response, starting on a new line and prefixed with '[FOLLOWUPS]: ' and separated by ' | '. Example:
[FOLLOWUPS]: How do we estimate the CAC? | What regulations apply here? | What is our moat?

[STARTUP CONTEXT INFORMATION]
${startupContext}

[PREVIOUS CONVERSATION HISTORY]
${historyText}

[CURRENT USER QUESTION]
Founder: ${messageContent}

Advisor Response:`;

  if (!genAI) {
    console.warn("⚠️ GEMINI_API_KEY is not configured or has placeholder value. Using streaming mock advisor response.");
    let mockResponse = generateMockAdvisorResponse(startup, cleanMessage);
    
    // Add mock follow-ups to the mock response
    let followUps = "";
    const q = cleanMessage.toLowerCase();
    if ((q.includes("market") && !q.includes("marketplace")) || q.includes("marketing") || q.includes("promote") || q.includes("acquire") || q.includes("go-to-market") || q.includes("gtm") || q.includes("vietnam") || q.includes("indonesia")) {
      followUps = "\n\n[FOLLOWUPS]: How do we track CAC? | What distribution channels are cheapest for rural communities? | How can we get cheap customer testimonials?";
    } else if (q.includes("jaipur") || q.includes("delhi") || q.includes("location") || q.includes("where")) {
      followUps = "\n\n[FOLLOWUPS]: When should we expand to the next city? | How do we recruit local engineering talent? | What tax incentives exist for startups here?";
    } else if (q.includes("pricing") || q.includes("price") || q.includes("monetize") || q.includes("charge") || q.includes("revenue model") || q.includes("transaction fee") || q.includes("subscription") || q.includes("carbon credit")) {
      followUps = "\n\n[FOLLOWUPS]: How do we test starter tier pricing? | Should we offer a free trial or freemium? | How do carbon credit certifications work for CleanTech?";
    } else if (q.includes("competitor") || q.includes("compete") || q.includes("rival") || q.includes("threat") || q.includes("moat") || q.includes("defensible") || q.includes("utility")) {
      followUps = "\n\n[FOLLOWUPS]: How do we prevent mimicry? | What is our direct technical moat? | How should we frame our pricing against incumbents?";
    } else if (q.includes("unit economics") || q.includes("cac") || q.includes("ltv") || q.includes("lifetime value") || q.includes("acquisition cost")) {
      followUps = "\n\n[FOLLOWUPS]: What is a healthy LTV:CAC ratio for CleanTech? | How do we reduce hardware deployment costs? | What metrics do seed investors look at?";
    } else if (q.includes("cost") || q.includes("reduce") || q.includes("save") || q.includes("expense")) {
      followUps = "\n\n[FOLLOWUPS]: What AWS services fit serverless best? | How do we draft freelance contracts? | What low-code support tools should we use?";
    } else if (q.includes("mvp") || q.includes("minimum viable") || q.includes("feature") || q.includes("launch first")) {
      followUps = "\n\n[FOLLOWUPS]: What is a Concierge MVP example? | How do we choose the single core loop? | What metrics should we monitor post-launch?";
    } else if (q.includes("blockchain") || q.includes("smart contract") || q.includes("ethereum") || q.includes("solana") || q.includes("hyperledger") || q.includes("database") || q.includes("architecture") || q.includes("layer") || q.includes("chain")) {
      followUps = "\n\n[FOLLOWUPS]: How do we audit smart contracts before launch? | What is the difference between Polygon PoS and Arbitrum for settlement? | Should we build our own blockchain node?";
    } else if (q.includes("regulat") || q.includes("compliance") || q.includes("license") || q.includes("permit") || q.includes("legal") || q.includes("policy") || q.includes("government")) {
      followUps = "\n\n[FOLLOWUPS]: How do regulatory sandboxes work for CleanTech? | What is the MAS Payment Services Act impact on energy tokens? | How do we structure B2B contracts to avoid retail energy regulations?";
    } else if (q.includes("fund") || q.includes("raise") || q.includes("investor") || q.includes("seed") || q.includes("capital") || q.includes("round") || q.includes("allocat")) {
      followUps = "\n\n[FOLLOWUPS]: Which SEA VCs focus on CleanTech? | How do we prepare a pitch deck for impact investors? | What milestones unlock a Series A?";
    } else if (q.includes("hire") || q.includes("team") || q.includes("talent") || q.includes("staff") || q.includes("recruit") || q.includes("role") || q.includes("engineer") || q.includes("co-founder")) {
      followUps = "\n\n[FOLLOWUPS]: How do we attract blockchain engineers on a startup salary? | Should our energy domain expert be a co-founder? | How do we structure equity vesting for early hires?";
    } else if (q.includes("pilot") || q.includes("metric") || q.includes("kpi") || q.includes("measure") || q.includes("village") || q.includes("household") || q.includes("trial") || q.includes("6-month") || q.includes("success")) {
      followUps = "\n\n[FOLLOWUPS]: How do we certify carbon offsets from our pilot? | What tools should we use to collect village energy data? | How do we scale from 500 to 5,000 households?";
    } else {
      followUps = "\n\n[FOLLOWUPS]: How do we onboard our first 100 users? | What compliance checks are required? | Can you review our growth strategy?";
    }
    
    const fullMockResponse = mockResponse + followUps;
    assistantContent = fullMockResponse;

    // Stream the mock response in chunks
    const chunkSize = 20;
    let index = 0;
    while (index < fullMockResponse.length) {
      await new Promise((resolve) => setTimeout(resolve, 30));
      const chunk = fullMockResponse.substring(index, index + chunkSize);
      index += chunkSize;
      onChunkCallback({ text: chunk });
    }
  } else {
    try {
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      const resultStream = await model.generateContentStream(prompt);
      
      for await (const chunk of resultStream.stream) {
        const chunkText = chunk.text();
        assistantContent += chunkText;
        onChunkCallback({ text: chunkText });
      }
      if (!assistantContent || !assistantContent.trim()) {
        throw new Error("Gemini API returned an empty stream.");
      }
    } catch (error) {
      console.error("❌ Gemini API Error in Chat Service Stream:", error.message);
      throw new Error(`Gemini API stream call failed: ${error.message}`);
    }
  }

  // 4. Save both user and assistant responses to conversation history atomically
  let updatedChat;
  const updateQuery = {
    $push: {
      messages: {
        $each: [
          { role: "user", content: cleanMessage, timestamp: new Date() },
          { role: "assistant", content: assistantContent, timestamp: new Date() }
        ]
      }
    }
  };

  try {
    updatedChat = await Chat.findOneAndUpdate(
      { startupId, userId },
      updateQuery,
      { new: true, upsert: true }
    );
  } catch (err) {
    if (err.code === 11000) {
      updatedChat = await Chat.findOneAndUpdate(
        { startupId, userId },
        updateQuery,
        { new: true, upsert: true }
      );
    } else {
      throw err;
    }
  }

  // 5. Return updated chat session details
  return {
    chatId: updatedChat._id,
    message: updatedChat.messages[updatedChat.messages.length - 1],
  };
};

module.exports = {
  sendMessage,
  streamMessage,
};
