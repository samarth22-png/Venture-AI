# VentureAI

- **What it is:** A full-stack platform that structures startup ideas into actionable business analyses, interactive planning dashboards, and context-aware advisor guidance.
- **The Problem:** Early-stage founders often have scattered, undocumented assumptions about their target market, pricing strategies, and business model.
- **The Solution:** VentureAI consolidates these inputs into a single dashboard containing structured analyses, numeric charts, and an interactive chat advisor.

## Why I built it

- **Scattered workflow:** Researching ideas typically involves switching constantly between search results, document editors, spreadsheets, and generic AI prompts.
- **Context decay:** Standard AI chat models frequently lose track of specific business details or require constant copy-pasting of context.
- **Unified dashboard:** I wanted a central hub where a founder describes their business once, receives immediate SWOT and competitor audits, and can chat with an advisor that retains all business parameters.

## What it does

- **Automated Startup Analysis:** Submits startup descriptions to Google Gemini and returns structured analyses covering market trends, target audience demographics, business models, SWOT analysis, and competitors.
- **Interactive AI Advisor:** A context-aware chatbot trained on the specific details, budget, and business stage of the selected startup.
- **Server-Sent Events (SSE) Streaming:** Streams chat advisor responses token-by-token for a fast, responsive user interface.
- **Interactive Analytics:** Generates startup readiness scores, risk distributions, and budget allocation charts using Recharts.
- **Downloadable Reports:** Generates professional, clean PDF reports of the generated business analyses using PDFKit.
- **Persistence & History:** Stores startup projects and chat histories securely in MongoDB, keeping data preserved across server restarts.

## Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, Vanilla CSS |
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB, Mongoose |
| **AI Integration** | Google Gemini API (gemini-2.5-flash & gemini-1.5-flash) |
| **Streaming** | Server-Sent Events (SSE) |
| **Authentication** | JWT, httpOnly cookies, Google OAuth |
| **Analytics** | Recharts |
| **Reports** | PDFKit |
| **Security** | Helmet, express-rate-limit, express-validator |

## How it works

1. **Profile Creation:** The user submits a startup profile detailing their name, target audience, budget, industry, and description.
2. **AI Analysis:** The backend sends this context to Gemini with strict JSON schema instructions, returning a detailed business overview.
3. **Mongoose Storage:** The backend validates and sanitizes the response, saving the startup and structured analysis to MongoDB.
4. **Analytics Extraction:** The frontend parses the structured data to render readiness indicators, risk categorization, and budget charts.
5. **Contextual Chat:** The AI Advisor retrieves the startup details and previous conversation history, streaming responses through SSE.

## Engineering highlights

- **Atomic Message Appends:** Replaced document-level `.save()` calls with atomic MongoDB `findOneAndUpdate` updates using `$push` and `$each`. This prevents duplicate messages and key write conflicts under concurrent requests.
- **V10 Markdown Integration:** Integrated `react-markdown` and `remark-gfm` for chat rendering, configuring custom AST node parsers to cleanly render bullet points, lists, bold text, and code blocks.
- **Sliding History Window:** Configured the advisor to pass only the last 20 messages of chat history to the Gemini API, maintaining low response latency and preventing prompt token overflow.
- **Project-Scoped Chat Isolation:** Built strict multi-tenant route checks to ensure users can only query or write to chat histories linked to startups they own.
- **Robust Schema Normalization:** Implemented a backend sanitization layer that intercepts Gemini JSON outputs, replacing empty arrays or missing properties with default schema values before writing to MongoDB.
- **Dynamic PDF Rendering:** Constructed a custom PDFKit generator featuring automated text wrapping, page height calculations, page breaks, and safe string sanitization to handle unicode characters.

## Project structure

```
VentureAI/
├── client/
│   ├── src/
│   │   ├── components/       # MessageBubble, SWOTCard, Navbar, StartupForm
│   │   ├── context/          # AuthContext, ThemeContext
│   │   ├── pages/            # DashboardPage, StartupDetailsPage, ChatPage
│   │   └── App.jsx           # App routes and layout entry
│   └── vite.config.js
├── server/
│   ├── config/               # Database connection scripts
│   ├── controllers/          # Request handlers (auth, startup, chat)
│   ├── middleware/           # auth, validation, rate limiters
│   ├── models/               # MongoDB schemas (User, Startup, Chat)
│   ├── routes/               # Express API endpoints
│   ├── services/             # AuthService, ChatService, GeminiService, ReportService
│   └── server.js             # Express app bootstrap
└── README.md
```

## Run locally

### 1. Clone the repository
```bash
git clone https://github.com/yourusername/VentureAI.git
cd VentureAI
```

### 2. Configure Environment Variables
Create a `.env` file inside the `server/` directory:
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/ventureai
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRE=7d
CLIENT_URL=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key
GOOGLE_CLIENT_ID=your_google_client_id
```

### 3. Install & Start Backend
```bash
cd server
npm install
npm run dev
```

### 4. Install & Start Frontend
```bash
cd ../client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

## Current limitations

- **Context Expiry:** The AI advisor relies on a sliding message history window, meaning older context from long conversations is cleared from the prompt memory.
- **Static Knowledge:** Market dynamics and competitor metrics are generated from the base AI model's training data rather than a live, active search crawler feed.
- **Monolithic Processing:** The backend runs AI analysis synchronously, which is suited for single-service apps rather than high-volume asynchronous queue architectures.

## Author

**Samarth Agarwal**  
B.Tech Computer Science Engineering  
