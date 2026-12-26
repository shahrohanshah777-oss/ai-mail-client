# Architecture

M'ai'L is a single Next.js app. The browser holds the interface state, the server talks to Gmail and the AI model, and there is no database.

![Architecture overview: the app connects Google sign-in, Gmail, Ollama and the UI](architecture.png)

## Where things live

| Path | Purpose |
| --- | --- |
| `src/app/page.tsx` | Main mail screen |
| `src/app/actions/mail.ts` | Server Actions for Gmail operations |
| `src/app/actions/ai.ts` | Categories, summaries and suggested replies |
| `src/app/api/chat/route.ts` | Assistant prompt, tools and streaming |
| `src/app/api/summarize-chat/route.ts` | Condenses older chat messages |
| `src/app/api/events/`, `src/app/api/webhooks/gmail/` | Push notifications |
| `src/components/chat/chat-sidebar.tsx` | Assistant panel; runs the tools |
| `src/hooks/` | Sync, categorization and suggested replies |
| `src/lib/gmail.ts` | Gmail REST API client |
| `src/lib/auth.ts` | Google sign-in and token refresh |
| `src/stores/emailStore.ts` | Shared UI state (Zustand) |

## How the assistant controls the UI

The model chooses a tool on the server, but nearly all tools run in the browser. There they update the same Zustand store that the rest of the interface uses.

```mermaid
sequenceDiagram
    actor User
    participant Chat as Assistant panel
    participant API as /api/chat
    participant LLM as Ollama
    participant Store as Zustand store
    participant Gmail as Gmail API

    User->>Chat: "Reply saying I'll be there at 3pm"
    Chat->>API: Messages + open email + UI state
    API->>LLM: Prompt + tool definitions
    LLM-->>Chat: Call replyToEmail (streamed through the API)
    Chat->>Store: Save the draft
    Chat-->>User: Show a draft card
    User->>Chat: Click Send, then confirm
    Chat->>Gmail: Send through a Server Action
```

| Tools | Effect |
| --- | --- |
| `searchEmails`, `openEmail`, `filterByLabel`, `filterByCategory` | Change what is on screen |
| `composeEmail`, `replyToEmail`, `forwardEmail` | Create a draft card |
| `sendDraft` | Opens the send confirmation; does not send |
| `deleteEmail`, `restoreEmail`, `starEmail`, `unstarEmail` | Change Gmail immediately |
| `summarizeEmail` | Runs on the server and returns a summary |
| `archiveEmail`, `markAsRead` | Not implemented: they report success but don't change Gmail |

To add a tool, define it in `src/app/api/chat/route.ts` and handle it in `onToolCall` in `chat-sidebar.tsx`.

To keep prompts small, each request includes only the last 10 messages. Older messages are condensed into a running summary.

## Live updates

The app looks for new mail in two ways. Both use the Gmail History API to fetch only what was added since the last check.

- **Polling** runs every 5 seconds, and is all you need locally.
- **Push** uses Google Cloud Pub/Sub. Gmail notifies `/api/webhooks/gmail`, which tells open browsers to sync through server-sent events at `/api/events`.

Push needs a public URL. To enable it:

1. Create a Pub/Sub topic and grant `gmail-api-push@system.gserviceaccount.com` the **Pub/Sub Publisher** role on it.
2. Add a push subscription pointing to `https://<your-domain>/api/webhooks/gmail`.
3. Set `GMAIL_PUBSUB_TOPIC` to `projects/<project-id>/topics/<topic-name>`.

Gmail watches expire after 7 days. The app renews the watch whenever the mail screen loads.

## Changing the model

The model name, `minimax-m3:cloud`, is set in three files:

- `src/app/api/chat/route.ts`
- `src/app/api/summarize-chat/route.ts`
- `src/app/actions/ai.ts`

To use a local model, pull one that supports tool calling and replace the name in all three. To use another provider, also replace the `createOpenAI` configuration in each file.

## Design decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Server Actions instead of a separate backend | One codebase, and Gmail calls stay on the server | Mail operations aren't available as a public API |
| Direct Gmail REST calls | Full control over MIME parsing and reply threading | More code to maintain than with Google's client library |
| Zustand for UI state | The assistant and the interface update the same state | Tool handlers must keep the store and Gmail in step |
| Ollama | No API key needed, and models are easy to swap | Everyone running the app needs Ollama |
| Polling alongside push | Works on `localhost`, where webhooks can't reach | Regular Gmail API requests while the app is open |

## Before deploying

The app was built to run locally. Address these points before putting it on the internet:

- **Authenticate the webhook.** `/api/webhooks/gmail` accepts any request. Verify the Pub/Sub token.
- **Remove the test bypass.** `src/middleware.ts` skips the sign-in check for any request with an `e2e-test=true` cookie. Gmail actions still need a valid session, but the AI chat endpoints do not.
- **Limit push events to their owner.** `/api/events` sends every notification, including the email address, to all connected browsers.
- **Remove sensitive logging.** Chat messages and email subjects are written to the server log.
- **Plan for multiple instances.** Push events use an in-memory emitter, so they only work within one server process.
- **Make Ollama reachable.** Its address is hard-coded to `http://localhost:11434/v1`.
- **Complete Google verification.** Google requires it for public apps that use restricted Gmail scopes.
