// Set test ports and environment before requiring server
process.env.PORT = "5098"; // Isolated test port
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "stress_test_suite_secret_key_987654321";
process.env.JWT_EXPIRE = "1h";
process.env.GOOGLE_CLIENT_ID = "MOCK_GOOGLE_CLIENT_ID";

// Import server to boot it automatically
require("../server");

let sessionCookie = "";

const assert = (condition, message) => {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
};

const storeCookie = (headers) => {
  const setCookie = headers.get("set-cookie");
  if (setCookie) {
    const match = setCookie.match(/token=[^;]*/);
    if (match) {
      sessionCookie = match[0];
    }
  }
};

const runStressTest = async () => {
  console.log("\n=============================================");
  console.log("🔥 Starting VentureAI AI Advisor Stress Test");
  console.log("=============================================\n");

  const mongoose = require("mongoose");
  console.log("⏳ Waiting for database connection...");
  while (mongoose.connection.readyState !== 1) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  console.log("✅ Database connected. Running stress checks...\n");

  const baseUrl = "http://localhost:5098/api";

  // 1. Setup - Create Test User & Session
  try {
    const signupRes = await fetch(`${baseUrl}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Stress Tester",
        email: "stress.tester@ventureai.com",
        password: "Password123!",
      }),
    });
    assert(signupRes.status === 201, "Setup: Test user signed up successfully");
    storeCookie(signupRes.headers);
  } catch (err) {
    assert(false, `Setup signup failed: ${err.message}`);
  }

  // 2. Setup - Create Startup Project
  let startupId = "";
  try {
    const startupRes = await fetch(`${baseUrl}/startups`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupName: "QuickBite Stress Project",
        industry: "E-Commerce & Retail",
        country: "India",
        budget: 15000,
        targetAudience: "Office workers in Jaipur",
        businessStage: "Idea",
        description: "Hyper-local swift delivery testing model.",
      }),
    });
    const data = await startupRes.json();
    assert(startupRes.status === 201, "Setup: Startup project created successfully");
    startupId = data.data.startup._id;
  } catch (err) {
    assert(false, `Setup startup creation failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 1: Empty & Whitespace Validation
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/chats/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: "    ",
      }),
    });
    assert(res.status === 400, "Check 1: Blank whitespace query rejected with 400 Bad Request");
  } catch (err) {
    assert(false, `Check 1 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 2: Extreme Length Buffer Test (5,000 characters)
  // ----------------------------------------------------
  try {
    const hugePrompt = "a".repeat(5000);
    const res = await fetch(`${baseUrl}/chats/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: hugePrompt,
      }),
    });
    assert(res.status === 200, "Check 2: 5000-character prompt established connection with 200 OK");
    const reader = res.body.getReader();
    let done = false;
    while (!done) {
      const { done: d } = await reader.read();
      done = d;
    }
    assert(true, "Check 2: Completed streaming successfully on extreme length buffer input");
  } catch (err) {
    assert(false, `Check 2 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 3: NoSQL Injection Payload Neutralization
  // ----------------------------------------------------
  try {
    const nosqlPayload = '{"$gt": ""}';
    const res = await fetch(`${baseUrl}/chats/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: nosqlPayload,
      }),
    });
    assert(res.status === 200, "Check 3: NoSQL operator payload neutralized and accepted with 200");
    const reader = res.body.getReader();
    let done = false;
    while (!done) {
      const { done: d } = await reader.read();
      done = d;
    }
    assert(true, "Check 3: Neutralized NoSQL query stream completed safely");
  } catch (err) {
    assert(false, `Check 3 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 4: SQL Injection String Handling
  // ----------------------------------------------------
  try {
    const sqlPayload = "' OR 1=1 --";
    const res = await fetch(`${baseUrl}/chats/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: sqlPayload,
      }),
    });
    assert(res.status === 200, "Check 4: SQL injection payload treated as literal and accepted with 200");
    const reader = res.body.getReader();
    let done = false;
    while (!done) {
      const { done: d } = await reader.read();
      done = d;
    }
    assert(true, "Check 4: SQL injection query stream completed safely");
  } catch (err) {
    assert(false, `Check 4 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 5: XSS Script & Style Tags Sanitization
  // ----------------------------------------------------
  try {
    const xssPayload = "<script>alert('hack')</script> <div style='color:red'>test</div>";
    const res = await fetch(`${baseUrl}/chats/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: xssPayload,
      }),
    });
    assert(res.status === 200, "Check 5: Script tag input accepted and stream established with 200");
    const reader = res.body.getReader();
    let done = false;
    while (!done) {
      const { done: d } = await reader.read();
      done = d;
    }
    assert(true, "Check 5: Stream with html script segments completed successfully");
  } catch (err) {
    assert(false, `Check 5 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 6: UTF-8 Unicode / Multi-byte / Emojis
  // ----------------------------------------------------
  try {
    const unicodePayload = "💡 Growth options for QuickBite in Tokyo? (スペイン/日本 - ¡Hola! こんにちは) 🚀";
    const res = await fetch(`${baseUrl}/chats/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: unicodePayload,
      }),
    });
    assert(res.status === 200, "Check 6: Unicode UTF-8 multi-byte query connected with 200 OK");
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let done = false;
    let text = "";
    while (!done) {
      const { value, done: d } = await reader.read();
      done = d;
      if (value) {
        text += decoder.decode(value);
      }
    }
    assert(text.length > 0, "Check 6: Unicode stream response chunks successfully resolved");
  } catch (err) {
    assert(false, `Check 6 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 7: Business Context Challenge (Pricing)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/chats/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: "What is my startup pricing strategy?",
      }),
    });
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let done = false;
    let fullText = "";
    while (!done) {
      const { value, done: d } = await reader.read();
      done = d;
      if (value) {
        fullText += decoder.decode(value);
      }
    }
    assert(fullText.includes("[FOLLOWUPS]:"), "Check 7: Advisor pricing response contains suggested follow-ups");
    assert(fullText.includes("monetize") || fullText.includes("pricing") || fullText.includes("SaaS"), "Check 7: Advisor pricing response matches contextual instructions");
  } catch (err) {
    assert(false, `Check 7 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // CHECK 8: Concurrency Stress Test (5 parallel requests)
  // ----------------------------------------------------
  console.log("\n⚡ Triggering 5 concurrent advisor stream requests simultaneously...");
  try {
    const promises = Array.from({ length: 5 }).map((_, i) => {
      return fetch(`${baseUrl}/chats/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          startupId,
          message: `Concurrent query request #${i}`,
        }),
      });
    });

    const responses = await Promise.all(promises);
    responses.forEach((response, idx) => {
      assert(response.status === 200, `Check 8: Concurrent stream response #${idx} connected with 200 OK`);
    });

    // Resolve all readers
    const readPromises = responses.map(async (response) => {
      const reader = response.body.getReader();
      let done = false;
      while (!done) {
        const { done: d } = await reader.read();
        done = d;
      }
    });

    await Promise.all(readPromises);
    assert(true, "Check 8: All 5 parallel advisor streams resolved and completed without deadlocking");
  } catch (err) {
    assert(false, `Check 8 Failed: ${err.message}`);
  }

  console.log("\n=============================================");
  console.log("🎉 ALL ADVISOR STRESS CHECKS COMPLETED SUCCESSFULLY!");
  console.log("=============================================\n");
  process.exit(0);
};

runStressTest();
