# VentureAI — AI Business Intelligence Platform

VentureAI is a production-grade, secure MERN (MongoDB, Express, React, Node) platform integrated with Google Gemini AI. It enables founders and business analysts to evaluate startup pitches, generate VC-grade business analysis, and consult an interactive AI advisor on GTM strategy, financials, and competitors.

---

## Technical Stack & Architecture

### Frontend
- **Framework**: React 19 + Vite 8 (with code splitting and lazy loading)
- **Styling**: Tailwind CSS v4
- **State & Context**: Context API (with optimized memoization to prevent rendering bottlenecks)
- **HTTP Client**: Axios (configured with request timeout and auto-redirect response interceptors)

### Backend
- **Framework**: Node.js + Express (standardized service layer pattern)
- **Database**: MongoDB Atlas (Mongoose) with query optimization and compound indexing
- **AI Integration**: Google Gemini 1.5 Flash (with resilient exponential backoff retry and prompt limits)
- **Security**: Helmet, express-rate-limit, input sanitization, JWT cookies

---

## Directory Structure

```
VentureAi/
├── client/                   # React + Vite Frontend
│   ├── src/
│   │   ├── components/       # SWOTCard, AnalysisCard, LoadingSpinner, MessageBubble, ChatInput
│   │   ├── context/          # AuthContext, ThemeContext (Memoized providers)
│   │   ├── layouts/          # DashboardLayout
│   │   ├── pages/            # Dashboard, CreateStartup, StartupDetails, ChatPage, Login, Signup
│   │   ├── services/         # Axios client with interceptors
│   │   └── App.jsx           # Routing & lazy page imports
│   └── vite.config.js
│
├── server/                   # Express.js Backend (MVC Service architecture)
│   ├── config/db.js          # Database connection
│   ├── controllers/          # Thin controllers delegating to service layers
│   ├── middleware/           # auth, sanitize, validate, rateLimiter
│   ├── models/               # Indexed schemas (User, Startup, Chat)
│   ├── routes/               # Express routing with validation chains
│   ├── services/             # AuthService, StartupService, ChatService, GeminiService
│   ├── scratch/              # Regression integration testing tools (api_test.js)
│   └── server.js             # Entry point
│
└── README.md
```

---

## API Endpoints

### Authentication (Rate-limited: 15 req/15 min)
| Method | Route | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/signup` | Create account | Public |
| POST | `/api/auth/login` | Login with credentials | Public |
| POST | `/api/auth/google` | Google OAuth Login/Signup | Public |
| POST | `/api/auth/logout` | Logout (clears cookies) | Protected |
| GET | `/api/auth/me` | Fetch active user session | Protected |

### Startup Analysis
| Method | Route | Description | Auth |
|---|---|---|---|
| POST | `/api/startups` | Create startup and run Gemini analysis | Protected |
| GET | `/api/startups` | Retrieve user startup list | Protected |
| GET | `/api/startups/:id` | Get specific startup details | Protected |
| DELETE | `/api/startups/:id` | Delete project (cascades to chat) | Protected |

### AI Consultant Chat
| Method | Route | Description | Auth |
|---|---|---|---|
| POST | `/api/chats` | Send message and receive advisor response | Protected |
| GET | `/api/chats/startup/:startupId` | Get conversation history | Protected |
| DELETE | `/api/chats/:chatId` | Clear entire conversation | Protected |

### Utilities
| Method | Route | Description | Auth |
|---|---|---|---|
| GET | `/api/health` | Service health status check | Public |

---

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB Atlas cluster or a running local MongoDB instance
- Google Gemini API key (optional; runs in fallback mock mode if not provided)
- Google Cloud Console client ID (optional; runs in mock mode for auth if not provided)

### 1. Setup Backend
1. Navigate to the server folder:
   ```bash
   cd server
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```
4. Start development server:
   ```bash
   npm run dev
   ```

### 2. Setup Frontend
1. Navigate to the client folder:
   ```bash
   cd client
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start frontend dev server:
   ```bash
   npm run dev
   ```

### 3. Running Regression & Integration Tests
We have built a fully self-contained automated API integration test suite. It boots up the server on an isolated port and leverages `mongodb-memory-server` to spin up a transient, in-memory MongoDB instance (fully isolating test database actions).
To execute the suite:
1. Navigate to the root directory.
2. Run:
   ```bash
   node server/scratch/api_test.js
   ```

To run the security and concurrency stress test suite (validating SQL/NoSQL injection prevention, XSS script sanitization, UTF-8 unicode encoding, and parallel stream load limits):
1. Navigate to the root directory.
2. Run:
   ```bash
   node server/scratch/advisor_stress_test.js
   ```

---

## Production Security & Optimizations
- **NoSQL Injection Guard**: Global sanitization middleware recursively strips any request key starting with `$` to avoid operator injection attacks.
- **Database Indexing**: Added composite index on `{ userId: 1, createdAt: -1 }` for startups and `{ userId: 1, startupId: 1 }` for chat histories to maintain rapid query response times as the dataset scales.
- **HTTP Hardening**: Helmet integration secures response headers against clickjacking, sniff attacks, and cross-site scripting vulnerabilities.
- **Gemini Singleton & Retry**: The Gemini generative client is loaded once. Analysis and chat calls utilize an exponential backoff retry mechanism to mitigate transit failures.
- **Memory Footprint Optimization**: Removed large packages like `mongodb-memory-server` from production dependencies, retaining them purely in `devDependencies`.
- **Frontend Performance**: Implemented lazy loading for routes and `useMemo`/`useCallback` hook memoization on all main contexts and search operations to prevent component re-render loops.
