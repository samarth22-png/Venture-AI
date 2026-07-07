// Set test ports and environment before requiring server
process.env.PORT = "5099";
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_suite_secret_key_1234567890";
process.env.JWT_EXPIRE = "1h";

// Mock Google Client ID to ensure Auth enters local mock mode
process.env.GOOGLE_CLIENT_ID = "YOUR_GOOGLE_CLIENT_ID_HERE";

// Import server to boot it automatically
require("../server");

let sessionCookie = "";
let backupCookie = ""; // To swap between users

const storeCookie = (headers) => {
  const setCookie = headers.get("set-cookie");
  if (setCookie) {
    const match = setCookie.match(/token=[^;]*/);
    if (match) {
      sessionCookie = match[0];
    }
  }
};

// Helper assertion function
const assert = (condition, message) => {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
};

const runTests = async () => {
  console.log("\n=============================================");
  console.log("🚀 Starting VentureAI Integration Test Suite");
  console.log("=============================================\n");

  const mongoose = require("mongoose");
  console.log("⏳ Waiting for database connection...");
  while (mongoose.connection.readyState !== 1) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  console.log("✅ Database connected. Running test cases...\n");

  const baseUrl = "http://localhost:5099/api";

  // ----------------------------------------------------
  // TEST 1: User Signup (POST /auth/signup)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice Founder",
        email: "alice@example.com",
        password: "password123",
      }),
    });
    const data = await res.json();
    assert(res.status === 201, "Test 1: Signup should return 201 Created");
    assert(data.success === true, "Test 1: Success flag should be true");
    assert(data.data.user.email === "alice@example.com", "Test 1: Email matches registered user");
    storeCookie(res.headers);
    assert(sessionCookie !== "", "Test 1: Session token cookie received");
  } catch (err) {
    assert(false, `Test 1 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 2: Duplicate Signup validation (POST /auth/signup)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice Duplicate",
        email: "alice@example.com",
        password: "password123",
      }),
    });
    const data = await res.json();
    assert(res.status === 400, "Test 2: Duplicate signup should return 400 Bad Request");
    assert(data.success === false, "Test 2: Success flag should be false");
    assert(data.message.includes("exists"), "Test 2: Error message mentions existing account");
  } catch (err) {
    assert(false, `Test 2 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 3: Validation checks (POST /auth/signup)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "",
        email: "invalid-email-format",
        password: "123", // too short
      }),
    });
    const data = await res.json();
    assert(res.status === 400, "Test 3: Invalid validation returns 400");
    assert(data.success === false, "Test 3: Success flag is false");
  } catch (err) {
    assert(false, `Test 3 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 4: User Login (POST /auth/login)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "alice@example.com",
        password: "password123",
      }),
    });
    const data = await res.json();
    assert(res.status === 200, "Test 4: Login returns 200 OK");
    assert(data.success === true, "Test 4: Success is true");
    storeCookie(res.headers);
    backupCookie = sessionCookie; // save alice cookie
  } catch (err) {
    assert(false, `Test 4 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 5: Get Current User Profile (GET /auth/me)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/auth/me`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200, "Test 5: Profile retrieval returns 200");
    assert(data.data.user.name === "Alice Founder", "Test 5: User data contains name");
  } catch (err) {
    assert(false, `Test 5 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 6: Google OAuth Mock Login (POST /auth/google)
  // ----------------------------------------------------
  let googleCookie = "";
  try {
    const mockPayload = {
      email: "googledev@example.com",
      name: "Google Developer",
      picture: "https://api.dicebear.com/7.x/initials/svg?seed=GD",
      mock: true,
    };
    const mockCredential = Buffer.from(JSON.stringify(mockPayload)).toString("base64");

    const res = await fetch(`${baseUrl}/auth/google`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: mockCredential }),
    });
    const data = await res.json();
    assert(res.status === 200, "Test 6: Google login mock endpoint returns 200");
    assert(data.data.user.email === "googledev@example.com", "Test 6: Returns Google user details");

    // Capture google user session cookie
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      const match = setCookie.match(/token=[^;]+/);
      if (match) googleCookie = match[0];
    }
  } catch (err) {
    assert(false, `Test 6 Failed: ${err.message}`);
  }

  // Restore session cookie to Alice for subsequent operations
  sessionCookie = backupCookie;

  // ----------------------------------------------------
  // TEST 7: Create Startup with Mock Gemini Analysis (POST /startups)
  // ----------------------------------------------------
  let startupId = "";
  try {
    const res = await fetch(`${baseUrl}/startups`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupName: "PixelForge",
        description: "An AI-powered design platform for web mockups.",
        industry: "Artificial Intelligence & SaaS",
        country: "India",
        targetAudience: "Design agencies and product managers",
        budget: "45000",
        businessStage: "Idea",
      }),
    });
    const data = await res.json();
    assert(res.status === 201, "Test 7: Create startup returns 201 Created");
    assert(data.success === true, "Test 7: Success is true");
    assert(data.data.startup.startupName === "PixelForge", "Test 7: Startup name correctly saved");
    assert(data.data.startup.analysis.swot.strengths.length > 0, "Test 7: SWOT strengths generated");
    startupId = data.data.startup._id;
  } catch (err) {
    assert(false, `Test 7 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 8: Get User's Startups (GET /startups)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/startups`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200, "Test 8: Get user's startups list returns 200");
    assert(data.data.count >= 1, "Test 8: Contains at least one startup project");
  } catch (err) {
    assert(false, `Test 8 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 9: Get Specific Startup Details (GET /startups/:id)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/startups/${startupId}`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200, "Test 9: Get startup by ID returns 200");
    assert(data.data.startup.startupName === "PixelForge", "Test 9: Correct startup returned");
  } catch (err) {
    assert(false, `Test 9 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 10: Unauthorized Startup Access (GET /startups/:id under other user)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/startups/${startupId}`, {
      method: "GET",
      headers: { Cookie: googleCookie }, // access Alice's project using Google user session
    });
    const data = await res.json();
    assert(res.status === 403, "Test 10: Unauthorized startup access returns 403 Forbidden");
    assert(data.success === false, "Test 10: Success flag is false");
  } catch (err) {
    assert(false, `Test 10 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 11: Send Chat Message to Advisor (POST /chats)
  // ----------------------------------------------------
  let chatId = "";
  try {
    const res = await fetch(`${baseUrl}/chats`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        startupId,
        message: "How can I launch my MVP in India?",
      }),
    });
    const data = await res.json();
    assert(res.status === 200, "Test 11: Chat message processed with 200");
    assert(data.data.message.role === "assistant", "Test 11: Received response from Advisor role");
    assert(data.data.message.content.length > 0, "Test 11: Advisor response content generated");
    chatId = data.data.chatId;
  } catch (err) {
    assert(false, `Test 11 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 11.5: Stream Chat Message to Advisor (POST /chats/stream)
  // ----------------------------------------------------
  try {
    const res = await fetch(
      `${baseUrl}/chats/stream`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          startupId,
          message: "What is my best growth strategy?",
        }),
      }
    );
    assert(res.status === 200, "Test 11.5: Chat stream returns 200 OK");
    assert(res.headers.get("content-type").includes("text/event-stream"), "Test 11.5: SSE content-type headers received");

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let finished = false;
    let accumulatedText = "";
    let buffer = "";

    while (!finished) {
      const { value, done } = await reader.read();
      finished = done;
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n\n");
        buffer = lines.pop();

        for (const line of lines) {
          if (line.trim().startsWith("data: ")) {
            const dataStr = line.trim().substring(6);
            if (dataStr) {
              const parsed = JSON.parse(dataStr);
              if (parsed.text) {
                accumulatedText += parsed.text;
              }
              if (parsed.status === "done") {
                assert(parsed.chatId !== undefined, "Test 11.5: Done chunk contains chatId");
                assert(parsed.message !== undefined, "Test 11.5: Done chunk contains final message object");
              }
            }
          }
        }
      }
    }

    assert(accumulatedText.length > 0, "Test 11.5: Stream generated non-empty text response");
    assert(accumulatedText.includes("[FOLLOWUPS]:"), "Test 11.5: Advisor response stream contains [FOLLOWUPS] delimited tags");
  } catch (err) {
    assert(false, `Test 11.5 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 12: Get Chat History (GET /chats/startup/:startupId)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/chats/startup/${startupId}`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200, "Test 12: Chat history retrieval returns 200");
    // Should have 4 messages: 2 user queries, 2 assistant responses
    assert(data.data.messages.length === 4, "Test 12: Chat contains exactly 4 messages in timeline");
  } catch (err) {
    assert(false, `Test 12 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 13: Reset Chat Conversation (DELETE /chats/:chatId)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/chats/${chatId}`, {
      method: "DELETE",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200, "Test 13: Delete conversation returns 200");
    assert(data.success === true, "Test 13: Success is true");
  } catch (err) {
    assert(false, `Test 13 Failed: ${err.message}`);
  }

  // Verify chat conversation has been cleared
  try {
    const res = await fetch(`${baseUrl}/chats/startup/${startupId}`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(data.data.messages.length === 0, "Test 13: Conversation verified cleared (0 messages)");
  } catch (err) {
    assert(false, `Test 13 verify Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 13.1: Download PDF Business Report (GET /startups/:id/report)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/startups/${startupId}/report`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    assert(res.status === 200, "Test 13.1: Download PDF for valid startup returns 200");
    assert(res.headers.get("content-type") === "application/pdf", "Test 13.1: Content-Type is application/pdf");
    assert(res.headers.get("content-disposition").includes("attachment; filename="), "Test 13.1: Content-Disposition is attachment");
    
    const buffer = await res.arrayBuffer();
    assert(buffer.byteLength > 0, "Test 13.1: PDF buffer size is greater than 0");
  } catch (err) {
    assert(false, `Test 13.1 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 13.2: Download PDF - Unauthenticated (GET /startups/:id/report)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/startups/${startupId}/report`, {
      method: "GET",
    });
    const data = await res.json();
    assert(res.status === 401, "Test 13.2: Unauthenticated download returns 401");
    assert(data.success === false, "Test 13.2: Success flag is false");
  } catch (err) {
    assert(false, `Test 13.2 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 13.3: Download PDF - Unauthorized another user (GET /startups/:id/report)
  // ----------------------------------------------------
  try {
    const signupRes = await fetch(`${baseUrl}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bob Thief",
        email: "bob@example.com",
        password: "password123",
      }),
    });
    
    let bobCookie = "";
    const setCookie = signupRes.headers.get("set-cookie");
    if (setCookie) {
      const match = setCookie.match(/token=[^;]*/);
      if (match) {
        bobCookie = match[0];
      }
    }

    const res = await fetch(`${baseUrl}/startups/${startupId}/report`, {
      method: "GET",
      headers: { Cookie: bobCookie },
    });
    const data = await res.json();
    assert(res.status === 403, "Test 13.3: Unauthorized download returns 403");
    assert(data.success === false, "Test 13.3: Success flag is false");
  } catch (err) {
    assert(false, `Test 13.3 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 13.4: Download PDF - Non-existent startupId (GET /startups/:id/report)
  // ----------------------------------------------------
  try {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await fetch(`${baseUrl}/startups/${fakeId}/report`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 404, "Test 13.4: Non-existent download returns 404");
    assert(data.success === false, "Test 13.4: Success flag is false");
  } catch (err) {
    assert(false, `Test 13.4 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 14: Delete Startup Project (DELETE /startups/:id)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/startups/${startupId}`, {
      method: "DELETE",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200, "Test 14: Delete startup returns 200");
    assert(data.success === true, "Test 14: Success is true");
  } catch (err) {
    assert(false, `Test 14 Failed: ${err.message}`);
  }

  // Verify startup is gone
  try {
    const res = await fetch(`${baseUrl}/startups/${startupId}`, {
      method: "GET",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 404, "Test 14: Post-delete get startup returns 404 Not Found");
    assert(data.success === false, "Test 14: Success flag is false");
  } catch (err) {
    assert(false, `Test 14 verify Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 15: Logout Session (POST /auth/logout)
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200, "Test 15: Logout returns 200 OK");
    assert(data.success === true, "Test 15: Success is true");
    storeCookie(res.headers);
  } catch (err) {
    assert(false, `Test 15 Failed: ${err.message}`);
  }

  // ----------------------------------------------------
  // TEST 16: Check Me after Logout (GET /auth/me) - Unauthorized Check
  // ----------------------------------------------------
  try {
    const res = await fetch(`${baseUrl}/auth/me`, {
      method: "GET",
      headers: { Cookie: sessionCookie }, // Cookie was cleared on logout
    });
    const data = await res.json();
    assert(res.status === 401, "Test 16: Requesting profile after logout returns 401");
    assert(data.success === false, "Test 16: Success is false");
  } catch (err) {
    assert(false, `Test 16 Failed: ${err.message}`);
  }

  console.log("\n=============================================");
  console.log("🎉 ALL TESTS PASSED SUCCESSFULLY! PROJECT IS STABLE");
  console.log("=============================================\n");
  process.exit(0);
};

runTests().catch((err) => {
  console.error("Test Suite execution crashed:", err);
  process.exit(1);
});
