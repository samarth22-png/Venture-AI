const fs = require('fs');
const filePath = 'C:/Users/Samarth/.gemini/antigravity-ide/brain/1c00aa5a-e86e-465c-954a-11535ded9bbc/test_report.pdf';
const content = fs.readFileSync(filePath, 'binary');

const hexMatches = content.match(/<[0-9a-fA-F]+>/g) || [];
let decodedStrings = [];

hexMatches.forEach(m => {
  const hex = m.substring(1, m.length - 1);
  let decoded = '';
  for (let i = 0; i < hex.length; i += 2) {
    const code = parseInt(hex.substring(i, i + 2), 16);
    decoded += String.fromCharCode(code);
  }
  decodedStrings.push(decoded);
});

const fullText = decodedStrings.join('');
console.log("Full reconstructed text length (no spaces):", fullText.length);

const invalidTokens = ['**', 'undefined', 'null', 'NaN', '[object Object]'];
const foundTokens = [];

invalidTokens.forEach(token => {
  if (fullText.includes(token)) {
    foundTokens.push(token);
  }
});

console.log("Invalid tokens found in full text:", foundTokens);

const pageMatches = fullText.match(/Page\s+\d+\s+of\s+\d+/gi) || [];
console.log("Footer page numbers found:", [...new Set(pageMatches)]);

const ventureAiMatches = fullText.match(/VentureAI/gi) || [];
console.log("VentureAI brand occurrences:", ventureAiMatches.length);

console.log("Snippet showing 'Year 1':", fullText.toLowerCase().includes('year 1') ? 'Yes' : 'No');
console.log("Snippet showing 'SP Group':", fullText.includes('SP Group') ? 'Yes' : 'No');
