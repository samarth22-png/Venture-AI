require('dotenv').config();
const { generateAnalysis } = require('../services/geminiService');

// Force development mode so the mock doesn't block
process.env.NODE_ENV = 'development';

const testStartup = {
  startupName: 'MediAssist AI',
  industry: 'Healthcare & MedTech',
  country: 'India',
  targetAudience: 'Rural Patients',
  businessStage: 'Idea',
  budget: 80000,
  description: 'An AI-powered telemedicine and symptom checker platform for rural patients in India who lack access to specialist doctors'
};

console.log('🚀 Testing LIVE Gemini 2.5 Flash analysis...');
console.log('⏳ This may take 10-20 seconds...\n');

generateAnalysis(testStartup).then(result => {
  console.log('✅ LIVE GEMINI ANALYSIS SUCCESS!\n');
  console.log('📋 Executive Summary (first 200 chars):');
  console.log(result.executiveSummary.slice(0, 200) + '...\n');
  
  console.log('🏢 Competitors identified:');
  if (result.competitors && result.competitors.length > 0) {
    result.competitors.forEach((c, i) => {
      console.log(`  ${i+1}. ${c.name} — ${c.description.slice(0, 80)}...`);
    });
  } else {
    console.log('  No structured competitors returned (check competitorAnalysis text)');
    console.log('  competitorAnalysis:', result.competitorAnalysis.slice(0, 200));
  }

  console.log('\n💡 First Risk:', result.risks[0]);
  console.log('🌱 First Opportunity:', result.growthOpportunities[0]);
  console.log('\n📊 SWOT counts:', {
    strengths: result.swot.strengths.length,
    weaknesses: result.swot.weaknesses.length,
    opportunities: result.swot.opportunities.length,
    threats: result.swot.threats.length
  });
}).catch(err => {
  console.error('❌ Analysis failed:', err.message);
});
