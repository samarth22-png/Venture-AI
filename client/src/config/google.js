// Google OAuth Client ID
// To get your own:
// 1. Go to https://console.cloud.google.com/
// 2. Create a new project (or select existing)
// 3. Go to APIs & Services > Credentials
// 4. Create OAuth 2.0 Client ID (Web application)
// 5. Add http://localhost:5173 to Authorized JavaScript origins
// 6. Copy the Client ID and paste it below

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID_HERE";
