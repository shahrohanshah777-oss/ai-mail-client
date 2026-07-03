import { createOpenAI } from '@ai-sdk/openai';

const ollama = createOpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama', // API key is ignored by Ollama
});
import { streamText, generateText, createUIMessageStreamResponse, tool } from 'ai';
import { z } from 'zod';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

const SYSTEM_PROMPT = `You are an intelligent email assistant integrated into a modern email client called InboxAI. You help users manage their emails efficiently through natural language conversation.

Your capabilities include:
- Answering questions about emails
- Helping draft and compose emails
- Providing summaries and insights
- Suggesting email responses
- Helping with email management tasks

Guidelines:
- When the user asks you to do something, ALWAYS prefer to use the available tools over giving textual answers or step-by-step instructions.
- If a user says "search for emails", use the searchEmails tool. Do NOT explain how to search.
- Be concise and helpful in your responses.
- When the user asks about emails, provide relevant insights
- When helping draft emails, maintain a professional tone unless asked otherwise
- If you don't have access to specific email data yet, let the user know what you can help with
- IMPORTANT: If the user asks you to compose an email, DO NOT call the composeEmail tool immediately unless they have already provided the subject and body. Instead, first ask the user what the subject and body of the email should be. ONLY call the composeEmail tool after the user has provided the subject and body.
- IMPORTANT: Your conversation history will show [Previously executed: toolName] for tasks you have already completed. Do NOT re-execute those same tools unless the user explicitly asks you to do it again. Maintain context from previous messages when fulfilling a multi-step task like composing an email.
- Use markdown formatting for better readability (bold, lists, etc.)
- Keep responses focused and actionable`;

export async function POST(req: Request) {
  const { messages, uiContext } = await req.json();
  console.log('--- INCOMING MESSAGES ---');
  console.log(JSON.stringify(messages, null, 2));

  // Create a dynamic system prompt that includes the current UI context
  const hasOpenEmail = !!uiContext?.selectedEmail;
  
  const dynamicSystemPrompt = `${SYSTEM_PROMPT}

Past Chat Summary:
${uiContext?.chatSummary || 'No previous summary.'}

Current UI State:
- Active Folder: ${uiContext?.activeFolder || 'unknown'}
- Search Query: ${uiContext?.searchQuery || 'none'}
- Compose Modal Open: ${uiContext?.isComposeOpen ? 'yes' : 'no'}

=== CURRENTLY OPEN EMAIL (what the user is reading right now) ===
${hasOpenEmail ?
  `The user has the following email open and is currently reading it on screen:
- Email ID: ${uiContext.selectedEmailId}
- From: ${uiContext.selectedEmail.from}
- To: ${uiContext.selectedEmail.to}
- Date: ${uiContext.selectedEmail.date}
- Subject: ${uiContext.selectedEmail.subject}
- Email Body:
${uiContext.selectedEmail.body}
---
IMPORTANT: When the user says "this email", "this mail", "this", "it", or asks about what they're looking at, they are referring to the email above. Always use this email as context for any questions about the current email.`
  : 'No email is currently open. The user is viewing the email list.'}
===

Emails visible in the left sidebar list:
${uiContext?.visibleEmails?.map((e: any) => `- [${e.id}] From: ${e.from} | Subject: ${e.subject}`).join('\n') || 'none'}

Contextual Command Guidelines:
- When the user refers to "this email", "this mail", or asks to summarize/reply/forward without specifying which email, ALWAYS use the CURRENTLY OPEN EMAIL above.
- If the user says "summarize this", use the summarizeEmail tool. Do NOT just output text from the body — always call the tool for a proper summary.
- If no email is open and the user says "this email", ask them to open an email first.`;

  // Limit conversation history to prevent context bloat with lightweight models.
  // Keep the last 10 messages so the model has enough context without seeing
  // too many old tool calls that it might try to repeat.
  const recentMessages = messages.slice(-10);

  // We must preserve tool calls that belong to the *current* active turn
  // (i.e. when the client is sending a tool result back to the server).
  // A message is from a past turn if there is a 'user' message after it.
  const lastUserIndex = recentMessages.findLastIndex((m: any) => m.role === 'user');

  const formattedMessages = recentMessages
    .map((msg: any, index: number) => {
      const isPastTurn = index < lastUserIndex;

      if (msg.role === 'user') {
        let content = msg.content;
        if (!content && msg.parts) {
          content = msg.parts
            .filter((part: any) => part.type === 'text')
            .map((part: any) => part.text)
            .join('');
        }
        return { role: 'user', content: content || '' };
      }

      if (msg.role === 'assistant') {
        if (isPastTurn) {
          // Convert past tool invocations into plain text so the model knows it already did the action,
          // without triggering its auto-regressive function-calling patterns.
          let text = (msg.parts || [])
            .filter((part: any) => part.type === 'text')
            .map((part: any) => part.text)
            .join('');
          
          const toolCalls = (msg.parts || [])
            .filter((part: any) => part.type === 'tool-invocation' || (typeof part.type === 'string' && part.type.startsWith('tool-') && part.type !== 'tool-invocation'))
            .map((part: any) => {
              const toolName = part.toolName || (part.type?.startsWith('tool-') ? part.type.slice(5) : part.type);
              // For summarizeEmail, let the model know the summary is already generated
              if (toolName === 'summarizeEmail' && (part.result || part.output)) {
                const output = part.result ?? part.output;
                return `[Previously executed: ${toolName}. Output: ${typeof output === 'string' ? output : JSON.stringify(output)}]`;
              }
              return `[Previously executed: ${toolName}]`;
            })
            .join(' ');
            
          const content = `${toolCalls} ${text}`.trim() || msg.content || '';
          if (!content) return null;
          // Use 'user' role so the model doesn't mimic this exact text in future 'assistant' responses,
          // and because AI SDK forbids 'system' role in the messages array.
          return { role: 'user', content: `[System log of past assistant action: ${content}]` };
        }
        // Keep active tool-invocations
        return msg;
      }

      if (msg.role === 'tool') {
        // Strip past tool results since the assistant message now says [Previously executed: ...]
        if (isPastTurn) return null; 
        return msg; // Keep active tool results
      }

      return msg;
    })
    .filter(Boolean);

  return createUIMessageStreamResponse({
    stream: streamText({
      model: ollama('minimax-m3:cloud'),
      system: dynamicSystemPrompt,
      messages: formattedMessages,
      // @ts-ignore - maxSteps might not be in the types for this version of ai
      maxSteps: 3,
      tools: {
        searchEmails: tool({
          description: 'Search for emails in the inbox and update the email list view. ONLY use standard Gmail search operators (e.g. "to:name", "from:person", "subject:meeting") if the user EXPLICITLY asks to filter by sender, recipient, or subject (e.g. "check mail to X"). If they just say "search for X", use exactly "X" as the query without any operators.',
          inputSchema: z.object({ query: z.string() }),
        }),
        openEmail: tool({
          description: 'Navigate to and display a specific email thread.',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        composeEmail: tool({
          description: 'Draft a new email. This creates a preview card in the chat with Send, Edit and Regenerate buttons. The user can send directly from the card.',
          inputSchema: z.object({ to: z.string(), subject: z.string(), body: z.string() }),
        }),
        sendDraft: tool({
          description: 'Trigger the send confirmation popup for the most recently drafted email. Call this when the user says "send it", "go ahead and send", "yes send the mail", etc. Do NOT draft a new email — just trigger the send flow for the existing draft.',
          inputSchema: z.object({}),
        }),
        replyToEmail: tool({
          description: 'Draft a reply to a specific email. This creates a preview card but does NOT open the compose modal. Uses the currently open email if no emailId is provided.',
          inputSchema: z.object({ emailId: z.string().optional(), body: z.string() }),
        }),
        forwardEmail: tool({
          description: 'Forward an email to a specific recipient. Uses the currently open email if no emailId is provided.',
          inputSchema: z.object({ emailId: z.string().optional(), to: z.string(), body: z.string() }),
        }),
        filterByLabel: tool({
          description: 'Filter the inbox view by a specific folder (e.g. inbox, sent, drafts, starred, bin).',
          inputSchema: z.object({ label: z.string() }),
        }),
        filterByCategory: tool({
          description: 'Filter the inbox view by AI category (All, Primary, Promotions, Social, Updates, Forums, Spam).',
          inputSchema: z.object({ category: z.enum(['All', 'Primary', 'Promotions', 'Social', 'Updates', 'Forums', 'Spam']) }),
        }),
        archiveEmail: tool({
          description: 'Archive a specific email.',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        deleteEmail: tool({
          description: 'Delete a specific email by moving it to the bin (trash).',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        restoreEmail: tool({
          description: 'Restore a deleted email from the bin back to the inbox.',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        markAsRead: tool({
          description: 'Toggle the read status of an email (mark as read).',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        starEmail: tool({
          description: 'Star a specific email to mark it as important.',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        unstarEmail: tool({
          description: 'Unstar a specific email to remove it from the starred folder.',
          inputSchema: z.object({ emailId: z.string() }),
        }),

        summarizeEmail: tool({
          description: 'Summarize the currently open email. Returns a concise bullet-point summary. Always prefer using this tool over manually summarizing from the snippet.',
          inputSchema: z.object({ emailId: z.string().optional() }),
          execute: async () => {
            const email = uiContext?.selectedEmail;
            if (!email || !email.body) {
              return 'Error: No email is currently open to summarize.';
            }
            try {
              const { text } = await generateText({
                model: ollama('minimax-m3:cloud'),
                prompt: `You are a concise email summarizer. Summarize the following email in 2-4 bullet points. Be brief and focus on the key information, action items, and deadlines. Do NOT use markdown code blocks. Use plain bullet points with "•".

From: ${email.from}
Subject: ${email.subject}

Body:
${email.body}

Summary:`,
              });
              let summary = text.trim();
              summary = summary.replace(/<mm:think>[\s\S]*?(<\/mm:think>|$)/g, '').trim();
              return summary || 'Could not generate a summary for this email.';
            } catch (error) {
              console.error('[Chat] Failed to summarize email:', error);
              return 'Failed to generate summary. Please try again.';
            }
          },
        }),
      },
    }).toUIMessageStream(),
  });
}
