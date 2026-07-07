// Set test ports and environment before requiring server
process.env.PORT = "5097";
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "settings_test_suite_secret_key_555";
process.env.JWT_EXPIRE = "1h";
process.env.GOOGLE_CLIENT_ID = "MOCK_GOOGLE_CLIENT_ID";

// Import server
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

const runSettingsTests = async () => {
  console.log("\n=============================================");
  console.log("⚙️ Starting VentureAI Settings API Integration Tests");
  console.log("=============================================\n");

  const mongoose = require("mongoose");
  console.log("⏳ Waiting for database connection...");
  while (mongoose.connection.readyState !== 1) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  console.log("✅ Database connected. Running test cases...\n");

  const baseUrl = "http://localhost:5097/api";

  // 1. Setup User
  try {
    const res = await fetch(`${baseUrl}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Settings Owner",
        email: "settings.owner@example.com",
        password: "password123",
      }),
    });
    assert(res.status === 201, "Setup: User created");
    storeCookie(res.headers);
  } catch (err) {
    assert(false, `Setup failed: ${err.message}`);
  }

  // 2. Test PROFILE UPDATE - Unauthenticated
  try {
    const res = await fetch(`${baseUrl}/auth/profile`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Unauthenticated Edit" }),
    });
    assert(res.status === 401, "Test 1: Unauthenticated profile update rejected with 401");
  } catch (err) {
    assert(false, `Test 1 Failed: ${err.message}`);
  }

  // 3. Test PROFILE UPDATE - Empty Name Validation
  try {
    const res = await fetch(`${baseUrl}/auth/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({ name: "   " }),
    });
    const data = await res.json();
    assert(res.status === 400, "Test 2: Empty name rejected with 400 Bad Request");
    assert(data.success === false, "Test 2: Success flag is false");
  } catch (err) {
    assert(false, `Test 2 Failed: ${err.message}`);
  }

  // 4. Test PROFILE UPDATE - Too Short Name Validation
  try {
    const res = await fetch(`${baseUrl}/auth/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({ name: "A" }),
    });
    const data = await res.json();
    assert(res.status === 400, "Test 3: Single-char name rejected with 400 Bad Request");
  } catch (err) {
    assert(false, `Test 3 Failed: ${err.message}`);
  }

  // 5. Test PROFILE UPDATE - Valid Name Update
  try {
    const res = await fetch(`${baseUrl}/auth/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({ name: "Settings Owner Updated" }),
    });
    const data = await res.json();
    assert(res.status === 200, "Test 4: Valid profile name update returns 200 OK");
    assert(data.data.user.name === "Settings Owner Updated", "Test 4: Name updated to 'Settings Owner Updated'");
  } catch (err) {
    assert(false, `Test 4 Failed: ${err.message}`);
  }

  // 6. Test PASSWORD UPDATE - Incorrect Current Password
  try {
    const res = await fetch(`${baseUrl}/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        currentPassword: "wrongpassword",
        newPassword: "newpassword123",
      }),
    });
    assert(res.status === 401, "Test 5: Incorrect current password rejected with 401");
  } catch (err) {
    assert(false, `Test 5 Failed: ${err.message}`);
  }

  // 7. Test PASSWORD UPDATE - Too Short New Password Validation
  try {
    const res = await fetch(`${baseUrl}/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        currentPassword: "password123",
        newPassword: "123",
      }),
    });
    assert(res.status === 400, "Test 6: Short new password (<6 chars) rejected with 400");
  } catch (err) {
    assert(false, `Test 6 Failed: ${err.message}`);
  }

  // 8. Test PASSWORD UPDATE - Valid Password Change
  try {
    const res = await fetch(`${baseUrl}/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        currentPassword: "password123",
        newPassword: "newpassword123",
      }),
    });
    assert(res.status === 200, "Test 7: Valid password update returns 200 OK");
  } catch (err) {
    assert(false, `Test 7 Failed: ${err.message}`);
  }

  // 9. Test LOGIN - Verify old password fails
  try {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "settings.owner@example.com",
        password: "password123",
      }),
    });
    assert(res.status === 401, "Test 8: Logging in with old password is rejected (401)");
  } catch (err) {
    assert(false, `Test 8 Failed: ${err.message}`);
  }

  // 10. Test LOGIN - Verify new password succeeds
  try {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "settings.owner@example.com",
        password: "newpassword123",
      }),
    });
    assert(res.status === 200, "Test 9: Logging in with new password succeeds (200)");
  } catch (err) {
    assert(false, `Test 9 Failed: ${err.message}`);
  }

  console.log("\n=============================================");
  console.log("🎉 ALL SETTINGS TESTS PASSED SUCCESSFULLY!");
  console.log("=============================================\n");
  process.exit(0);
};

runSettingsTests().catch((err) => {
  console.error("Settings tests crashed:", err);
  process.exit(1);
});
