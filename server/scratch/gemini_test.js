require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const modelsToTry = [
  'gemini-1.5-flash-latest',
  'gemini-1.5-pro-latest',
  'gemini-2.0-flash-lite',
  'gemini-2.5-flash',
];

async function testModels() {
  for (const modelName of modelsToTry) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { maxOutputTokens: 100 }
      });
      const result = await model.generateContent('Say: GEMINI_OK');
      const text = result.response.text();
      console.log(`✅ ${modelName} WORKS: "${text.trim().slice(0, 60)}"`);
      return modelName; // first working model
    } catch (e) {
      console.log(`❌ ${modelName}: ${e.message.slice(0, 100)}`);
    }
  }
}

testModels().then(working => {
  if (working) console.log('\n🎯 Best model to use:', working);
  else console.log('\n⚠️  No models worked - check API key quota or billing');
});
