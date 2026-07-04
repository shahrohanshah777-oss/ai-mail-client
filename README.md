# M'ai'L — Processity Hiring Task Submission

This repository contains my submission for the Processity AI-Powered Mail Web Application hiring task. 

M'ai'L is an intelligent email client built with Next.js that connects to a real Gmail account. It features an integrated AI assistant (powered locally by Ollama) that can control the UI programmatically—composing emails, navigating views, and executing actions based on natural language commands.

![Architecture](./docs/architecture.png)

##  How to Set It Up and Run It Locally

### Prerequisites
- **Node.js** (v20+ recommended)
- **npm** (v10+)
- **Ollama** installed locally (for zero-cost local LLM inference)

### 1. Clone & Install
```bash
git clone https://github.com/shahrohanshah777-oss/ai-mail-client.git
cd ai-mail-client
npm install
```

### 2. Environment Variables
Create a `.env.local` file in the root directory.

> **⚠️ Security Note:** I am providing my active Google Cloud API keys below strictly for your convenience during this review, as this is a private repository. In a real-world scenario, these would never be committed to source control and would be injected via a CI/CD pipeline or Secrets Manager.

```env
NEXTAUTH_URL=http://localhost:3000
AUTH_SECRET=7f8a9e2bc3d4f5a6b7c8d9e0f1a2b3c4

GOOGLE_CLIENT_ID=300329553344-uh03l4fdkneijf338fi557i5uuv3gong.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
```

### 3. Test Account Login
To eliminate friction during your review, the application is pre-configured to accept the following dummy Google account:
- **Email:** `hiringtasktestid@gmail.com`
- **Password:** `hiring_ai_mail`

When you run the app, simply log in with these credentials to skip all Google Cloud setup.

<details>
<summary><strong>Alternative: Configure your own Google Cloud Console (Optional)</strong></summary>

If you prefer not to use the dummy test account, you can set up your own GCP project:
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project and enable the **Gmail API**.
3. Go to **Credentials** -> Create **OAuth 2.0 Client ID** (Web application).
   - Add Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
4. Set up the **OAuth consent screen** and add the following scopes:
   - `openid`, `email`, `profile`
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/gmail.modify`
   - `https://mail.google.com/`
5. Add your Google email address as a Test User.
6. Place your generated `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local`.
</details>

### 4. Setup Local AI (Ollama)

```bash
irm https://ollama.com/install.ps1 | iex
ollama run minimax-m3:cloud
```
If this fails or crashes, you need to connect your machine to your online Ollama account.

Once your account is connected and Ollama is running, pull the model and serve it:
```bash
ollama serve
ollama pull minimax-m3:cloud
```

### 5. Run the Application
```bash
npm run dev
```
Open `http://localhost:3000` and sign in with the dummy/actual Google account.

---

## Architecture Decisions and Trade-offs

### 1. Next.js App Router & Server Actions
**Decision:** Used Next.js 16 with Server Actions instead of a traditional separate Node/Express backend.
**Rationale:** Co-locates data fetching with the components. It eliminates a separate REST API layer, reduces boilerplate, and ensures OAuth access tokens securely remain on the server.

### 2. Direct Gmail REST API vs. Node Mailer / Wrappers
**Decision:** Wrote a custom wrapper (`src/lib/gmail.ts`) around the native Gmail REST API v1.
**Rationale:** Existing wrappers lack robust support for edge cases like precise MIME tree parsing (handling `text/html` vs `text/plain`), batch operations, and RFC 2822 threading headers (`In-Reply-To`, `References`). Building a direct integration provided maximum control over email fetching and composing.

### 3. Zustand for State Management (The AI UI Controller)
**Decision:** Used Zustand to manage the global UI state (selected emails, active folders, compose modal state).
**Rationale:** The core requirement was that the AI *controls* the UI. Zustand's flat, action-based API makes it trivial to mutate UI state synchronously from the AI tool-calling handlers (`onToolCall`). It is significantly lighter than Redux and easier to integrate with the Vercel AI SDK than React Context.

### 4. Ollama (Local LLM) over OpenAI/Anthropic
**Decision:** Used Ollama running a local model (`minimax-m3:cloud`) via the Vercel AI SDK.
**Rationale:** Zero API costs and no rate limits during development and evaluation. Since the Vercel AI SDK is provider-agnostic, swapping to `gpt-4o` or `gemini-1.5-pro` for production is a one-line change.
**Trade-off:** Requires the evaluator to have Ollama installed locally to test the AI features, preventing a simple one-click live demo deployment.

### 5. 3-Tier Real-Time Sync Strategy
**Decision:** Implemented a hybrid sync strategy: Google Cloud Pub/Sub (Production) → Server-Sent Events (SSE) → Polling Fallback (Local Dev).
**Rationale:** Pub/Sub requires a publicly accessible webhook, which doesn't work on `localhost`. To ensure the "Real-Time Mail Sync" requirement worked seamlessly during local evaluation, I implemented a 5-second polling fallback using the Gmail History API, which fetches *only* delta changes since the last sync.

---

## Demo


1. **AI Controlling the Compose Modal** ------------------------
                                                               |
2. **AI Filtering and UI Updates** -----------------------------------------> https://drive.google.com/drive/folders/1qnR1Wp-OSybv6SS0-DW6W0f2gvYVW7mK?usp=sharing
                                                               |
3. **UI features (Human-in-the-loop Send)**---------------------
   

---

## What I'd Improve with More Time

1. **Attachment Support:** Currently, the app detects and flags if an email has an attachment, but the UI to download or preview them inline is not implemented.
2. **Robust Error Propagation:** Server actions currently catch API errors and throw generic messages (e.g., `"Failed to fetch emails"`). I would improve this to pass specific Google API errors (like rate limits or token expirations) down to the client so the UI can render actionable error toasts.
3. **Optimistic UI Updates:** While the app syncs real-time, actions like trashing or archiving an email wait for the server response before updating the UI. Implementing optimistic updates would make the interface feel much snappier.
4. **Cloud LLM Fallback:** Implement a fallback to OpenAI or Gemini if the local Ollama instance is unreachable, allowing for a hosted live demo.
5. **Caching & Offline Support:** Implement service workers and IndexedDB to cache recent emails and allow the user to read the inbox while offline.
