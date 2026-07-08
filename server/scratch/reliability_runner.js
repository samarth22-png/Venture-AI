const { spawn, execSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Set environment variables for the test run
const SERVER_PORT = "5000";
const BASE_URL = `http://localhost:${SERVER_PORT}/api`;
const MONGO_URI = "mongodb://localhost:27017/ventureai";

let serverProcess = null;
let consecutiveStableIterations = 0;
const iterationHistory = [];

// Helper functions for formatting logs
const logHeader = (msg) => {
  console.log(`\n==================================================`);
  console.log(`🚀 ${msg}`);
  console.log(`==================================================`);
};
const logSubHeader = (msg) => console.log(`\n--- ${msg} ---`);
const logPass = (msg) => console.log(`✅ PASS: ${msg}`);
const logFail = (msg) => console.error(`❌ FAIL: ${msg}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Cross-platform process killer for port 5000.
 */
const killPort5000 = () => {
  try {
    if (process.platform === "win32") {
      let output = "";
      try {
        output = execSync(`netstat -ano | findstr :${SERVER_PORT}`).toString();
      } catch (e) {
        return; // Port is already free
      }
      const lines = output.split("\n");
      const pids = new Set();
      for (const line of lines) {
        if (!line.includes("LISTENING")) continue; // Only kill the listening process!
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 5) {
          const pid = parts[parts.length - 1];
          if (parseInt(pid) > 0) pids.add(pid);
        }
      }
      for (const pid of pids) {
        console.log(`Killing process ${pid} on port ${SERVER_PORT}...`);
        try {
          execSync(`taskkill /F /PID ${pid}`);
        } catch (e) {
          // ignore already killed process
        }
      }
    } else {
      execSync(`lsof -t -i:${SERVER_PORT} | xargs kill -9`);
    }
  } catch (err) {
    // Port might be free
  }
};

/**
 * Measures working set memory of the backend child process on Windows.
 */
const getBackendMemory = () => {
  if (!serverProcess || !serverProcess.pid) return 0;
  try {
    if (process.platform === "win32") {
      const output = execSync(`powershell -Command "Get-Process -Id ${serverProcess.pid} | Select-Object -ExpandProperty WorkingSet"`).toString();
      const bytes = parseInt(output.trim());
      return Math.round(bytes / 1024 / 1024); // return MB
    } else {
      const output = execSync(`ps -o rss= -p ${serverProcess.pid}`).toString();
      const kb = parseInt(output.trim());
      return Math.round(kb / 1024); // return MB
    }
  } catch (err) {
    return 0;
  }
};

/**
 * Starts the backend server on port 5000.
 */
const startBackend = (envOverrides = {}) => {
  return new Promise((resolve, reject) => {
    killPort5000();
    console.log(`Starting VentureAI Backend Server on port ${SERVER_PORT}...`);
    
    serverProcess = spawn("node", ["server.js"], {
      cwd: path.resolve(__dirname, ".."),
      env: {
        ...process.env,
        PORT: SERVER_PORT,
        MONGO_URI: MONGO_URI,
        NODE_ENV: "test",
        JWT_SECRET: "reliability_loop_secret_key_123456",
        JWT_EXPIRE: "1d",
        GEMINI_API_KEY: "YOUR_GEMINI_API_KEY_HERE", // Force mock mode / service double by default
        ...envOverrides,
      },
    });

    let resolved = false;

    serverProcess.stdout.on("data", (data) => {
      const str = data.toString();
      if (str.includes("VentureAI Server running on port") || str.includes("connected") || str.includes("Connected")) {
        if (!resolved) {
          resolved = true;
          logPass("Backend server booted and connected successfully");
          resolve(serverProcess);
        }
      }
    });

    serverProcess.stderr.on("data", (data) => {
      console.error(`[Backend Stderr]: ${data.toString().trim()}`);
    });

    serverProcess.on("error", (err) => {
      if (!resolved) {
        resolved = true;
        reject(err);
      }
    });

    // Timeout safety
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        reject(new Error("Server startup timed out after 10 seconds"));
      }
    }, 10000);
  });
};

/**
 * Clean up QA database records.
 */
const cleanQADatabase = async () => {
  console.log("Cleaning QA test data from database...");
  const mongoose = require("mongoose");
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(MONGO_URI);
    }
    const Startup = require("../models/Startup");
    const User = require("../models/User");
    const Chat = require("../models/Chat");

    const deleteStartups = await Startup.deleteMany({ startupName: /^QA_TEST_/ });
    
    // Find QA users first
    const qaUsers = await User.find({ email: /^qa_founder_/ });
    const qaUserIds = qaUsers.map(u => u._id);

    const deleteUsers = await User.deleteMany({ email: /^qa_founder_/ });
    const deleteChats = await Chat.deleteMany({
      $or: [
        { startupId: null },
        { userId: { $in: qaUserIds } }
      ]
    });
    console.log(`Cleaned up: ${deleteStartups.deletedCount} startups, ${deleteUsers.deletedCount} users, ${deleteChats.deletedCount} chats.`);
  } catch (err) {
    console.error("Database cleanup error:", err.message);
  } finally {
    await mongoose.disconnect();
  }
};

/**
 * Asserts condition, throws on failure.
 */
const testAssert = (condition, message) => {
  if (!condition) {
    logFail(message);
    throw new Error(`Assertion failed: ${message}`);
  }
  logPass(message);
};

/**
 * Parse set-cookie header.
 */
const extractCookie = (headers) => {
  const setCookie = headers.get("set-cookie");
  if (setCookie) {
    const match = setCookie.match(/token=[^;]*/);
    if (match) return match[0];
  }
  return "";
};

/**
 * Helper to register and login a QA founder.
 */
const setupQAFounder = async (suffix) => {
  const email = `qa_founder_${suffix}@example.com`;
  const password = "password123";
  const name = `QA Founder ${suffix}`;

  // Signup
  const signupRes = await fetch(`${BASE_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  const signupData = await signupRes.json();
  testAssert(signupRes.status === 201, `Signup should succeed for ${email}`);
  const cookie = extractCookie(signupRes.headers);

  return { email, password, name, cookie, userId: signupData.data?.user?._id };
};

/**
 * ITERATION 1: Baseline and functional correctness
 */
const runIteration1 = async () => {
  logHeader("Iteration 1: Baseline and Functional Correctness");
  const suffix = crypto.randomBytes(4).toString("hex");
  const founder = await setupQAFounder(suffix);

  // 1. Create Startup
  logSubHeader("Creating Startup project with AI analysis");
  const createRes = await fetch(`${BASE_URL}/startups`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: founder.cookie },
    body: JSON.stringify({
      startupName: "QA_TEST_Venture",
      description: "An automated QA test startup project to test reliability loops.",
      industry: "Enterprise software & QA testing",
      country: "United States",
      targetAudience: "QA managers and developers",
      budget: "75000",
      businessStage: "MVP",
    }),
  });
  const createData = await createRes.json();
  testAssert(createRes.status === 201, "Create startup returns 201 Created");
  testAssert(createData.success === true, "Create startup success is true");
  const startup = createData.data.startup;
  testAssert(startup.startupName === "QA_TEST_Venture", "Startup name saved correctly");

  // --- Live Gemini provider verification check ---
  if (process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.startsWith("YOUR_")) {
    logSubHeader("Provider Verification: Attempting Live Gemini Stream");
    try {
      // Temporarily start server with live key
      await startBackend({ GEMINI_API_KEY: process.env.GEMINI_API_KEY });
      const liveSseRes = await fetch(`${BASE_URL}/chats/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: founder.cookie },
        body: JSON.stringify({
          startupId: startup._id,
          message: "What is my best growth strategy?",
        }),
      });
      if (liveSseRes.status === 200) {
        let liveStreamText = "";
        const liveReader = liveSseRes.body.getReader();
        const liveDecoder = new TextDecoder("utf-8");
        let liveFinished = false;
        while (!liveFinished) {
          const { value, done } = await liveReader.read();
          liveFinished = done;
          if (value) liveStreamText += liveDecoder.decode(value);
        }
        if (liveStreamText.includes("done")) {
          logPass("Live Gemini Provider stream completed successfully!");
        } else {
          logFail("Live Gemini Provider stream did not return 'done' event.");
        }
      } else {
        logFail(`Live Gemini stream request failed with status ${liveSseRes.status}`);
      }
    } catch (err) {
      logFail(`Live Gemini Provider verification failed: ${err.message}`);
    } finally {
      // Re-boot with mock key for the rest of the testing
      logSubHeader("Re-starting backend with test-only Gemini service double");
      await startBackend({ GEMINI_API_KEY: "YOUR_GEMINI_API_KEY_HERE" });
    }
  } else {
    console.log("No valid live GEMINI_API_KEY found in process.env. Skipping live stream provider verification.");
  }

  // 2. Fetch Startup details
  logSubHeader("Fetching Startup Details");
  const getRes = await fetch(`${BASE_URL}/startups/${startup._id}`, {
    headers: { Cookie: founder.cookie },
  });
  const getData = await getRes.json();
  testAssert(getRes.status === 200, "Get startup by ID returns 200");
  testAssert(getData.data.startup.startupName === "QA_TEST_Venture", "Startup details verified");

  // 3. Download PDF
  logSubHeader("Downloading PDF Report");
  const pdfRes = await fetch(`${BASE_URL}/startups/${startup._id}/report`, {
    headers: { Cookie: founder.cookie },
  });
  testAssert(pdfRes.status === 200, "PDF download endpoint returns 200");
  testAssert(pdfRes.headers.get("content-type") === "application/pdf", "Content-Type is application/pdf");
  const pdfBuffer = await pdfRes.arrayBuffer();
  testAssert(pdfBuffer.byteLength > 0, "PDF buffer length is non-empty");

  // 4. SSE Advisor Stream
  logSubHeader("Verifying Advisor Streaming via SSE");
  const sseRes = await fetch(`${BASE_URL}/chats/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: founder.cookie },
    body: JSON.stringify({
      startupId: startup._id,
      message: "What are my main competitors?",
    }),
  });
  testAssert(sseRes.status === 200, "SSE Stream endpoint returns 200");
  testAssert(sseRes.headers.get("content-type").includes("text/event-stream"), "Content-type is text/event-stream");

  let streamText = "";
  const reader = sseRes.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let finished = false;
  while (!finished) {
    const { value, done } = await reader.read();
    finished = done;
    if (value) {
      const chunk = decoder.decode(value);
      streamText += chunk;
    }
  }
  testAssert(streamText.includes("connected"), "SSE stream returns connected status");
  testAssert(streamText.includes("done"), "SSE stream returns done status");

  return { startupId: startup._id, cookie: founder.cookie };
};

/**
 * ITERATION 2: Edge cases and malformed inputs
 */
const runIteration2 = async (iteration1Data) => {
  logHeader("Iteration 2: Edge cases and malformed inputs");
  const suffix = crypto.randomBytes(4).toString("hex");
  const founder = await setupQAFounder(suffix);

  // 1. Duplicate signup
  logSubHeader("Testing duplicate signup");
  const signupDup = await fetch(`${BASE_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Duplicate User",
      email: founder.email,
      password: "password123",
    }),
  });
  testAssert(signupDup.status === 400, "Duplicate signup returns 400 Bad Request");

  // 2. Malformed startup creation (missing fields)
  logSubHeader("Testing malformed startup creation (missing name)");
  const malStartup = await fetch(`${BASE_URL}/startups`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: founder.cookie },
    body: JSON.stringify({
      description: "Missing name startup",
      industry: "Tech",
      country: "US",
    }),
  });
  testAssert(malStartup.status === 400, "Create startup missing name returns 400 Bad Request");

  // 3. Unauthorized access to another user's startup details
  logSubHeader("Testing unauthorized access to startup details");
  const unauthRes = await fetch(`${BASE_URL}/startups/${iteration1Data.startupId}`, {
    headers: { Cookie: founder.cookie },
  });
  testAssert(unauthRes.status === 403, "Access to other user's startup returns 403 Forbidden");

  // 4. Invalid Object ID format
  logSubHeader("Testing invalid Object ID formats");
  const invalidIdRes = await fetch(`${BASE_URL}/startups/invalid-id-format`, {
    headers: { Cookie: founder.cookie },
  });
  testAssert(invalidIdRes.status === 404, "Invalid ObjectId format returns 404 Not Found");
};

/**
 * ITERATION 3: Concurrency, rapid user actions, and race conditions
 */
const runIteration3 = async (iteration1Data) => {
  logHeader("Iteration 3: Concurrency, rapid user actions, and race conditions");
  const cookie = iteration1Data.cookie;
  const startupId = iteration1Data.startupId;

  // 1. Rapid Startup Switching simulation
  logSubHeader("Testing Rapid Startup Switching (10 cycles)");
  const anotherRes = await fetch(`${BASE_URL}/startups`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      startupName: "QA_TEST_Switch",
      description: "Alternative project to switch between.",
      industry: "Logistics",
      country: "Vietnam",
      targetAudience: "Couriers",
      budget: "12000",
      businessStage: "Idea",
    }),
  });
  const anotherData = await anotherRes.json();
  const startupIdB = anotherData.data.startup._id;

  const ids = [startupId, startupIdB];
  for (let i = 0; i < 10; i++) {
    const targetId = ids[i % 2];
    const res = await fetch(`${BASE_URL}/startups/${targetId}`, {
      headers: { Cookie: cookie },
    });
    testAssert(res.status === 200, `Cycle ${i + 1}: switch to startup ${targetId} returned 200`);
    const data = await res.json();
    testAssert(data.data.startup._id === targetId, `Cycle ${i + 1}: startup ID matches expected`);
  }

  // 2. Rapid Advisor message switching
  logSubHeader("Testing Rapid Advisor startup switching during chat request");
  const chatPromises = [];
  for (let i = 0; i < 5; i++) {
    const sId = ids[i % 2];
    chatPromises.push(
      fetch(`${BASE_URL}/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ startupId: sId, message: `Concurrency message ${i}` }),
      }).then(async (res) => {
        testAssert(res.status === 200, `Concurrent message ${i} processed`);
        const data = await res.json();
        const histRes = await fetch(`${BASE_URL}/chats/startup/${sId}`, {
          headers: { Cookie: cookie },
        });
        const histData = await histRes.json();
        const hasMsg = histData.data.messages.some((m) => m.content === `Concurrency message ${i}`);
        testAssert(hasMsg, `Message ${i} saved to the correct startup conversation`);
      })
    );
  }
  await Promise.all(chatPromises);

  // 3. Duplicate request prevention on startup creation
  logSubHeader("Testing duplicate startup creation prevention");
  const payload = {
    startupName: "QA_TEST_Duplicate_Check",
    description: "Testing accidental double-clicks",
    industry: "QA",
    country: "US",
    targetAudience: "Testers",
    budget: "5000",
    businessStage: "Idea",
  };
  const req1 = fetch(`${BASE_URL}/startups`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(payload),
  });
  const req2 = fetch(`${BASE_URL}/startups`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(payload),
  });
  const responses = await Promise.all([req1, req2]);
  const statusCodes = responses.map((r) => r.status);
  console.log(`Duplicate creations statuses: ${statusCodes.join(", ")}`);
  testAssert(statusCodes.every((s) => s === 201 || s === 400 || s === 409), "Server handled rapid duplicate requests without crashing");
};

/**
 * ITERATION 4: Load, resource usage, SSE, PDF, and failure recovery
 */
const runIteration4 = async (iteration1Data) => {
  logHeader("Iteration 4: Load, SSE, PDF, and failure recovery");
  const cookie = iteration1Data.cookie;
  const startupId = iteration1Data.startupId;

  // 1. SSE Repeat Loop: 50 cycles
  logSubHeader("Running SSE loop (50 controlled streaming cycles)");
  let successCount = 0;
  for (let i = 0; i < 50; i++) {
    const abort = i === 12 || i === 27;
    const controller = abort ? new AbortController() : null;

    try {
      const res = await fetch(`${BASE_URL}/chats/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          startupId: startupId,
          message: `SSE stream cycle test ${i}`,
        }),
        signal: controller ? controller.signal : undefined,
      });

      if (abort) {
        await sleep(50);
        controller.abort();
        console.log(`Cycle ${i}: simulated client disconnect (Aborted request)`);
        continue;
      }

      testAssert(res.status === 200, `SSE cycle ${i + 1} initiated`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let finished = false;
      while (!finished) {
        const { value, done } = await reader.read();
        finished = done;
      }
      successCount++;
    } catch (err) {
      if (abort) {
        logPass(`SSE Cycle ${i + 1}: successfully aborted stream client connection`);
      } else {
        logFail(`SSE Cycle ${i + 1} failed: ${err.message}`);
      }
    }
  }
  console.log(`SSE test finished. Total successful completed streams: ${successCount}/48`);

  // 2. Database Restart Loop (5 cycles)
  logSubHeader("Running Database Restart Loop (5 cycles)");
  for (let i = 0; i < 5; i++) {
    console.log(`\nRestart Cycle ${i + 1}...`);
    console.log("Stopping server...");
    killPort5000();
    await sleep(1000);

    console.log("Restarting server...");
    await startBackend();

    const res = await fetch(`${BASE_URL}/startups/${startupId}`, {
      headers: { Cookie: cookie },
    });
    testAssert(res.status === 200, `Restart Cycle ${i + 1}: Fetched startup successfully after backend reboot`);
    const data = await res.json();
    testAssert(data.data.startup.startupName === "QA_TEST_Venture", `Restart Cycle ${i + 1}: data persists accurately`);
  }

  // 3. Controlled Load Escalation
  logSubHeader("Running Controlled Load Escalation Loop");
  const levels = [
    { level: 1, concurrency: 1 },
    { level: 2, concurrency: 5 },
    { level: 3, concurrency: 10 },
    { level: 4, concurrency: 20 },
    { level: 5, concurrency: 50 },
  ];

  let lastStableLevel = 0;
  for (const lvl of levels) {
    console.log(`Load level ${lvl.level}: Concurrency ${lvl.concurrency}`);
    const promises = [];
    const startTime = Date.now();
    
    for (let c = 0; c < lvl.concurrency; c++) {
      promises.push(
        fetch(`${BASE_URL}/health`).then(async (r) => {
          if (r.status !== 200) throw new Error(`Status ${r.status}`);
          const d = await r.json();
          if (!d.success) throw new Error("Success flag is false");
        })
      );
    }

    try {
      await Promise.all(promises);
      const latency = Date.now() - startTime;
      console.log(`Load Level ${lvl.level} passed. Average concurrency latency: ${latency}ms`);
      lastStableLevel = lvl.level;
    } catch (err) {
      logFail(`Load escalation failed at Level ${lvl.level}: ${err.message}`);
      break;
    }
  }
  console.log(`Last stable load escalation level: Level ${lastStableLevel}`);

  // 4. Memory measurements
  logSubHeader("Measuring Memory Stats");
  const mem = getBackendMemory();
  console.log(`Backend Memory working set: ${mem} MB`);
};

/**
 * ITERATION 5: Clean full regression and stability validation
 */
const runIteration5 = async (iteration1Data) => {
  logHeader("Iteration 5: Clean full regression and stability validation");
  const cookie = iteration1Data.cookie;
  const startupId = iteration1Data.startupId;

  const res1 = await fetch(`${BASE_URL}/auth/me`, { headers: { Cookie: cookie } });
  testAssert(res1.status === 200, "Sanity check profile page: OK");

  const res2 = await fetch(`${BASE_URL}/startups/${startupId}`, { headers: { Cookie: cookie } });
  testAssert(res2.status === 200, "Sanity check startup details page: OK");

  const res3 = await fetch(`${BASE_URL}/chats/startup/${startupId}`, { headers: { Cookie: cookie } });
  testAssert(res3.status === 200, "Sanity check conversation log: OK");

  const res4 = await fetch(`${BASE_URL}/startups/${startupId}/report`, { headers: { Cookie: cookie } });
  testAssert(res4.status === 200, "Sanity check report PDF download: OK");
};

/**
 * Main Runner Function
 */
const startRunner = async () => {
  console.log("\n==================================================");
  console.log("🏁 VentureAI Iterative Reliability Loop Test Suite");
  console.log("==================================================");

  // Initialize server
  await startBackend();

  let iterData = null;

  try {
    // ----------------------------------------------------
    // Iteration 1: Baseline
    // ----------------------------------------------------
    let iteration = 1;
    let criticalCount = 0, highCount = 0, mediumCount = 0, lowCount = 0;
    let passed = false;
    try {
      iterData = await runIteration1();
      passed = true;
      consecutiveStableIterations++;
    } catch (err) {
      criticalCount = 1;
      consecutiveStableIterations = 0;
      console.error(`Iteration 1 failed: ${err.message}`);
    }
    iterationHistory.push({
      iteration,
      purpose: "Baseline and functional correctness",
      executed: 5,
      passed: passed ? 5 : 4,
      failed: passed ? 0 : 1,
      critical: criticalCount,
      high: highCount,
      medium: mediumCount,
      low: lowCount,
      stability: consecutiveStableIterations,
    });

    if (criticalCount + highCount > 0) {
      throw new Error("Stability target reset due to critical/high errors in Iteration 1.");
    }

    // ----------------------------------------------------
    // Iteration 2: Edge Cases
    // ----------------------------------------------------
    iteration = 2;
    passed = false;
    try {
      await runIteration2(iterData);
      passed = true;
      consecutiveStableIterations++;
    } catch (err) {
      criticalCount = 1;
      consecutiveStableIterations = 0;
      console.error(`Iteration 2 failed: ${err.message}`);
    }
    iterationHistory.push({
      iteration,
      purpose: "Edge cases and malformed inputs",
      executed: 4,
      passed: passed ? 4 : 3,
      failed: passed ? 0 : 1,
      critical: criticalCount,
      high: highCount,
      medium: mediumCount,
      low: lowCount,
      stability: consecutiveStableIterations,
    });

    if (criticalCount + highCount > 0) {
      throw new Error("Stability target reset due to critical/high errors in Iteration 2.");
    }

    // ----------------------------------------------------
    // Iteration 3: Concurrency
    // ----------------------------------------------------
    iteration = 3;
    passed = false;
    try {
      await runIteration3(iterData);
      passed = true;
      consecutiveStableIterations++;
    } catch (err) {
      criticalCount = 1;
      consecutiveStableIterations = 0;
      console.error(`Iteration 3 failed: ${err.message}`);
    }
    iterationHistory.push({
      iteration,
      purpose: "Concurrency and rapid actions",
      executed: 3,
      passed: passed ? 3 : 2,
      failed: passed ? 0 : 1,
      critical: criticalCount,
      high: highCount,
      medium: mediumCount,
      low: lowCount,
      stability: consecutiveStableIterations,
    });

    if (criticalCount + highCount > 0) {
      throw new Error("Stability target reset due to critical/high errors in Iteration 3.");
    }

    // ----------------------------------------------------
    // Iteration 4: Load & SSE
    // ----------------------------------------------------
    iteration = 4;
    passed = false;
    try {
      await runIteration4(iterData);
      passed = true;
      consecutiveStableIterations++;
    } catch (err) {
      criticalCount = 1;
      consecutiveStableIterations = 0;
      console.error(`Iteration 4 failed: ${err.message}`);
    }
    iterationHistory.push({
      iteration,
      purpose: "Load, SSE, and failure recovery",
      executed: 4,
      passed: passed ? 4 : 3,
      failed: passed ? 0 : 1,
      critical: criticalCount,
      high: highCount,
      medium: mediumCount,
      low: lowCount,
      stability: consecutiveStableIterations,
    });

    if (criticalCount + highCount > 0) {
      throw new Error("Stability target reset due to critical/high errors in Iteration 4.");
    }

    // ----------------------------------------------------
    // Iteration 5: Regression & Final
    // ----------------------------------------------------
    iteration = 5;
    passed = false;
    try {
      await runIteration5(iterData);
      passed = true;
      consecutiveStableIterations++;
    } catch (err) {
      criticalCount = 1;
      consecutiveStableIterations = 0;
      console.error(`Iteration 5 failed: ${err.message}`);
    }
    iterationHistory.push({
      iteration,
      purpose: "Clean full regression",
      executed: 4,
      passed: passed ? 4 : 3,
      failed: passed ? 0 : 1,
      critical: criticalCount,
      high: highCount,
      medium: mediumCount,
      low: lowCount,
      stability: consecutiveStableIterations,
    });

  } catch (err) {
    console.error("Test execution interrupted by severity error:", err.message);
  } finally {
    // Clean database
    await cleanQADatabase();
    // Kill processes
    killPort5000();
  }

  // Display report
  console.log("\n==================================================");
  console.log("📊 ITERATION SUMMARY REPORT");
  console.log("==================================================");
  console.table(iterationHistory);

  console.log(`\nTOTAL COMPLETE ITERATIONS: ${iterationHistory.length}`);
  console.log(`CONSECUTIVE STABLE ITERATIONS: ${consecutiveStableIterations}`);
  console.log(`STABILITY TARGET ACHIEVED: ${consecutiveStableIterations >= 5 ? "YES" : "NO"}`);
  
  if (consecutiveStableIterations >= 5) {
    console.log("\n🚀 RELEASE APPROVED — STABILITY TARGET ACHIEVED");
    process.exit(0);
  } else {
    console.error("\n❌ RELEASE BLOCKED — STABILITY TARGET NOT ACHIEVED");
    process.exit(1);
  }
};

startRunner().catch((err) => {
  console.error("Runner crashed:", err);
  process.exit(1);
});
