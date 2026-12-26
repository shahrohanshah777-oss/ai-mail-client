# M'ai'L

An AI-assisted Gmail client. Ask the assistant to find, summarize, draft or file email, and it drives the interface for you.

![M'ai'L showing the inbox, an open email with suggested replies, and the AI assistant panel](docs/screenshot.png)

<sub>Shown with built-in sample data.</sub>

**[Watch the demo videos](https://drive.google.com/drive/folders/1qnR1Wp-OSybv6SS0-DW6W0f2gvYVW7mK?usp=sharing)** · **[Read about the architecture](docs/ARCHITECTURE.md)**

## Features

- **An assistant that controls the UI.** It can search, open emails, switch folders and categories, star, delete, restore, and draft new messages, replies and forwards.
- **You approve every send.** The assistant only prepares drafts. Nothing it writes is sent until you confirm.
- **AI help while reading.** One-click summaries, suggested replies, and automatic inbox categories.
- **A working Gmail client.** Threads, compose, reply, forward, drafts, search, stars and bin, using your real mailbox.
- **Live updates.** New mail appears within seconds.
- **Responsive, with dark mode.** Layouts for desktop, tablet and mobile.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand, Auth.js (NextAuth v5), Vercel AI SDK, Ollama, Gmail REST API, Vitest and Playwright.

## Getting started

You need [Node.js](https://nodejs.org) 20.9 or later, a Google account, and [Ollama](https://ollama.com/download) with a free Ollama account.

### 1. Install

```bash
git clone https://github.com/shahrohanshah777-oss/ai-mail-client.git
cd ai-mail-client
npm install
```

### 2. Create Google credentials

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com).
2. Set up the **OAuth consent screen**. Add your Gmail address as a **test user**, and add these scopes:
   - `openid`, `email`, `profile`
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/gmail.modify`
   - `https://mail.google.com/`
3. Under **Credentials**, create an **OAuth client ID** of type **Web application** with this authorized redirect URI:

   ```
   http://localhost:3000/api/auth/callback/google
   ```

### 3. Configure the environment

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Required | Value |
| --- | --- | --- |
| `NEXTAUTH_URL` | Yes | `http://localhost:3000` |
| `AUTH_SECRET` | Yes | A random string; see below |
| `GOOGLE_CLIENT_ID` | Yes | From step 2 |
| `GOOGLE_CLIENT_SECRET` | Yes | From step 2 |
| `GMAIL_PUBSUB_TOPIC` | No | Enables [Gmail push notifications](docs/ARCHITECTURE.md#live-updates) on a deployed app |

To generate `AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Git ignores `.env.local`. Never commit real credentials.

### 4. Set up the AI model

With Ollama installed and running:

```bash
ollama signin
ollama pull minimax-m3:cloud
```

> [!IMPORTANT]
> `minimax-m3:cloud` runs on Ollama's servers, not on your computer, so the email content used by AI features is sent there. See [Privacy](#privacy).

### 5. Run

```bash
npm run dev
```

Open <http://localhost:3000> and sign in with the Google account you added as a test user.

## Things to ask the assistant

- "Show me emails from Sarah"
- "Summarize this email"
- "Reply saying I'll be there at 3pm"
- "Forward this to david@example.com"
- "Show my promotions"

## Privacy

- **Mailbox access:** the app requests full Gmail access. You can revoke it at any time from your [Google Account](https://myaccount.google.com/connections).
- **What the AI sees:** opening an email sends its text to the model for suggested replies. Inbox senders, subjects and snippets are sent for categorization. Chat messages include the open email and details of the first few in the list.
- **Storage:** there is no database. AI categories are cached in your browser, and Google tokens are kept in an encrypted session cookie.
- **Logs:** the server prints chat messages and some email subjects to its console. Remove this logging before deploying.

To keep AI processing on your own machine, [use a local model](docs/ARCHITECTURE.md#changing-the-model).

## Testing

```bash
npx vitest run src        # unit tests
npx playwright install    # first time only
npm run test:e2e          # end-to-end tests
```

The end-to-end tests build the app and use sample emails, so they don't need a Google account. Stop anything running on port 3000 first.

## Troubleshooting

| Problem | Try |
| --- | --- |
| Google shows `redirect_uri_mismatch` | Check that the redirect URI exactly matches the one in step 2 |
| Google shows `access_denied` | Add your account as a test user on the OAuth consent screen |
| "Failed to fetch emails" | Check that the Gmail API is enabled, then sign out and back in |
| The assistant doesn't respond | Run `ollama run minimax-m3:cloud "hello"` to check that Ollama is running and signed in |

## Known limitations

- Attachments are detected but can't be opened or downloaded.
- The assistant's "archive" and "mark as read" commands report success but don't change anything in Gmail yet.
- Replies sent from the assistant's draft card go out as new messages instead of joining the original thread.
- The app is designed for local use. See [Before deploying](docs/ARCHITECTURE.md#before-deploying).

## Roadmap

- Attachment previews and downloads
- Specific, actionable error messages
- Instant UI updates for actions such as delete
- A hosted-model option, so the app can run without Ollama
- Offline reading
