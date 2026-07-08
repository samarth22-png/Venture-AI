require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey || apiKey === "YOUR_GEMINI_API_KEY_HERE" || apiKey.startsWith("YOUR_")) {
  console.log("LIVE GEMINI TEST NOT PERFORMED: GEMINI_API_KEY is not configured in local environment.");
  process.exit(0);
}

console.log("GEMINI_API_KEY is present. Starting live Gemini API request verification...");
const genAI = new GoogleGenerativeAI(apiKey);

async function testGemini() {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent("Respond with exactly the word 'HELLOWORLD'.");
    const text = result.response.text().trim();
    if (text.includes("HELLOWORLD")) {
      console.log("LIVE GEMINI TEST PASSED: Gemini responded correctly.");
      process.exit(0);
    } else {
      console.error(`❌ LIVE GEMINI TEST FAILED: Unexpected response: "${text}"`);
      process.exit(1);
    }
  } catch (err) {
    console.error(`❌ LIVE GEMINI TEST FAILED: Error: ${err.message}`);
    process.exit(1);
  }
}

testGemini();
