/**
 * SolariGrid Founder Scenario Test Suite
 * =======================================
 * Creates a heavy, realistic CleanTech startup and fires a battery of
 * real, tough founder questions at the AI Advisor endpoint.
 *
 * For each question we validate:
 *   1.  HTTP 200 OK with SSE content-type headers
 *   2.  Non-empty streamed response text
 *   3.  [FOLLOWUPS]: tag is present (context-aware follow-up pills)
 *   4.  Response contains at least one domain-relevant keyword
 *   5.  Chat history grows correctly after each query
 */

process.env.PORT = "5096";
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "solarigrid_scenario_secret_key";
process.env.JWT_EXPIRE = "1h";
process.env.GOOGLE_CLIENT_ID = "MOCK_GOOGLE_CLIENT_ID";

require("../server");

// ─── Helpers ────────────────────────────────────────────────────────────────

let sessionCookie = "";
let startupId = "";
let chatId = "";
let totalMessages = 0;

const storeCookie = (headers) => {
  const setCookie = headers.get("set-cookie");
  if (setCookie) {
    const match = setCookie.match(/token=[^;]*/);
    if (match) sessionCookie = match[0];
  }
};

const assert = (condition, label) => {
  if (!condition) {
    console.error(`  ❌ FAIL: ${label}`);
    process.exit(1);
  }
  console.log(`  ✅ PASS: ${label}`);
};

const baseUrl = "http://localhost:5096/api";

/**
 * Sends one question to the streaming advisor endpoint.
 * Returns the full concatenated SSE text payload.
 */
const ask = async (question, label) => {
  console.log(`\n  💬 [${label}]`);
  console.log(`     Q: "${question}"`);

  const res = await fetch(`${baseUrl}/chats/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie,
    },
    body: JSON.stringify({ startupId, message: question }),
  });

  assert(res.status === 200, `${label}: SSE endpoint returns 200 OK`);
  assert(
    (res.headers.get("content-type") || "").includes("text/event-stream"),
    `${label}: Content-Type is text/event-stream`
  );

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let fullText = "";
  let buffer = "";
  let done = false;

  while (!done) {
    const { value, done: d } = await reader.read();
    done = d;
    if (value) {
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (line.trim().startsWith("data: ")) {
          const raw = line.trim().substring(6);
          if (raw) {
            try {
              const parsed = JSON.parse(raw);
              if (parsed.text) fullText += parsed.text;
              if (parsed.status === "done") {
                if (parsed.chatId) chatId = parsed.chatId;
              }
            } catch {}
          }
        }
      }
    }
  }

  totalMessages += 2; // user + assistant
  return fullText;
};

// ─── Main Test Runner ────────────────────────────────────────────────────────

const runScenario = async () => {
  const mongoose = require("mongoose");

  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║  🌞 SolariGrid Founder Scenario — AI Advisor Test    ║");
  console.log("╚══════════════════════════════════════════════════════╝\n");
  console.log("⏳ Waiting for database...");

  while (mongoose.connection.readyState !== 1) {
    await new Promise((r) => setTimeout(r, 500));
  }
  console.log("✅ Database ready.\n");

  // ── SETUP: Register user ──────────────────────────────────────────────────
  console.log("═══ SETUP: Register Founder Account ═══");
  const signupRes = await fetch(`${baseUrl}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Arjun Mehta",
      email: "arjun@solarigrid.io",
      password: "SolariGrid2025!",
    }),
  });
  assert(signupRes.status === 201, "Founder account created (201)");
  storeCookie(signupRes.headers);

  // ── SETUP: Create SolariGrid startup ─────────────────────────────────────
  console.log("\n═══ SETUP: Register SolariGrid Startup ═══");
  const startupRes = await fetch(`${baseUrl}/startups`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sessionCookie },
    body: JSON.stringify({
      startupName: "SolariGrid",
      industry: "CleanTech & Sustainability",
      country: "Singapore",
      budget: 120000,
      targetAudience:
        "Off-grid rural communities and industrial solar micro-grids in Southeast Asia",
      businessStage: "Idea",
      description:
        "An AI-powered decentralized microgrid platform that uses blockchain smart " +
        "contracts to automate peer-to-peer excess solar energy trading, providing " +
        "scalable, stable, and low-cost electricity for underserved communities across " +
        "Southeast Asia. The platform aggregates distributed rooftop panels, battery " +
        "storage nodes, and industrial solar farms into a single tokenized marketplace " +
        "where prosumers sell surplus energy and consumers buy from the nearest clean " +
        "source in real time, reducing both transmission loss and dependence on diesel " +
        "generators.",
    }),
  });
  const startupData = await startupRes.json();
  assert(startupRes.status === 201, "SolariGrid startup created (201)");
  startupId = startupData.data.startup._id;
  console.log(`  🏭 Startup ID: ${startupId}`);

  // ── QUESTION BATTERY ──────────────────────────────────────────────────────

  const questions = [
    {
      label: "Q1 — Market Entry",
      q: "What is the best go-to-market strategy for SolariGrid to enter rural Vietnam and Indonesia first?",
      keywords: ["market", "entry", "partner", "pilot", "community", "rural", "local"],
    },
    {
      label: "Q2 — Revenue Model",
      q: "How should we structure our revenue model — transaction fees on energy trades, subscription SaaS, or carbon credit monetization?",
      keywords: ["revenue", "fee", "subscription", "carbon", "monetize", "token", "credit", "model"],
    },
    {
      label: "Q3 — Regulatory Hurdles",
      q: "What are the regulatory and compliance risks of running a peer-to-peer energy trading platform in Singapore and Vietnam?",
      keywords: ["regulat", "compliance", "license", "government", "policy", "permit", "grid"],
    },
    {
      label: "Q4 — Blockchain Viability",
      q: "Is blockchain really necessary for our platform or should we use a traditional database with smart contracts only at settlement?",
      keywords: ["blockchain", "smart contract", "database", "settlement", "ledger", "transaction", "decentrali"],
    },
    {
      label: "Q5 — Unit Economics",
      q: "How do we calculate and improve our unit economics — what should our Customer Acquisition Cost and Lifetime Value look like?",
      keywords: ["CAC", "LTV", "unit economics", "cost", "customer", "lifetime", "acquisition", "margin"],
    },
    {
      label: "Q6 — Competitive Moat",
      q: "What is our defensible moat against large utility companies that could replicate our marketplace model with their existing infrastructure?",
      keywords: ["moat", "defensible", "utility", "advantage", "barrier", "competitive", "replicate"],
    },
    {
      label: "Q7 — Fundraising",
      q: "We have $120,000 in budget. How should we allocate capital between technology build, BD partnerships, and compliance, and when should we raise our Seed round?",
      keywords: ["capital", "seed", "raise", "fund", "investor", "allocate", "budget", "round"],
    },
    {
      label: "Q8 — Tech Architecture",
      q: "Should SolariGrid's platform be built on Ethereum Layer 2, Solana, or a private Hyperledger chain for best speed-cost tradeoff in energy micro-transactions?",
      keywords: ["ethereum", "solana", "hyperledger", "layer", "chain", "blockchain", "transaction", "speed", "cost"],
    },
    {
      label: "Q9 — Team & Hiring",
      q: "We are 3 co-founders. What are the first 5 key hires we need to make SolariGrid production-ready in 12 months?",
      keywords: ["hire", "team", "engineer", "talent", "founder", "role", "CTO", "lead", "staff"],
    },
    {
      label: "Q10 — Pilot Strategy",
      q: "Design a 6-month pilot program for SolariGrid in a rural Indonesian village with 500 households. What are the key success metrics?",
      keywords: ["pilot", "metric", "village", "household", "success", "KPI", "trial", "measure", "6-month"],
    },
  ];

  console.log("\n═══ AI ADVISOR — 10-QUESTION FOUNDER BATTERY ═══");

  for (const { label, q, keywords } of questions) {
    const text = await ask(q, label);

    assert(text.length > 0, `${label}: Response is non-empty`);
    assert(
      text.includes("[FOLLOWUPS]:"),
      `${label}: Response contains [FOLLOWUPS] context pills`
    );

    // At least one domain-specific keyword present
    const hit = keywords.some((kw) => text.toLowerCase().includes(kw.toLowerCase()));
    assert(hit, `${label}: Response is domain-relevant (contains expected keywords)`);

    // Print a 120-char preview
    const preview = text.replace(/\[FOLLOWUPS\]:.*$/s, "").trim().slice(0, 120);
    console.log(`     Preview: "${preview}..."`);
  }

  // ── VERIFY HISTORY DEPTH ──────────────────────────────────────────────────
  console.log("\n═══ POST-BATTERY: Verifying Chat History ═══");
  const histRes = await fetch(`${baseUrl}/chats/startup/${startupId}`, {
    method: "GET",
    headers: { Cookie: sessionCookie },
  });
  const histData = await histRes.json();
  assert(histRes.status === 200, "Chat history retrieves with 200 OK");
  assert(
    histData.data.messages.length === totalMessages,
    `Chat history contains exactly ${totalMessages} messages (10 questions + 10 advisor replies)`
  );

  // ── FINAL ─────────────────────────────────────────────────────────────────
  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║  🎉 ALL 10 FOUNDER QUESTIONS PASSED — ADVISOR READY  ║");
  console.log("╚══════════════════════════════════════════════════════╝\n");
  process.exit(0);
};

runScenario();
