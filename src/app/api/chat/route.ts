import { createOpenAI } from '@ai-sdk/openai';

const ollama = createOpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama', // API key is ignored by Ollama
});
import { streamText, createUIMessageStreamResponse, tool } from 'ai';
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
  const dynamicSystemPrompt = `${SYSTEM_PROMPT}

Past Chat Summary:
${uiContext?.chatSummary || 'No previous summary.'}

Current UI State:
- Active Folder: ${uiContext?.activeFolder || 'unknown'}
- Selected Email ID: ${uiContext?.selectedEmailId || 'none'}
- Search Query: ${uiContext?.searchQuery || 'none'}
- Compose Modal Open: ${uiContext?.isComposeOpen ? 'yes' : 'no'}

Visible Emails in List:
${uiContext?.visibleEmails?.map((e: any) => `- [${e.id}] From: ${e.from} | Subject: ${e.subject}`).join('\n') || 'none'}

Currently Viewing Email:
${uiContext?.selectedEmail ? 
  `From: ${uiContext.selectedEmail.from}
To: ${uiContext.selectedEmail.to}
Date: ${uiContext.selectedEmail.date}
Subject: ${uiContext.selectedEmail.subject}
Body Snippet: ${uiContext.selectedEmail.snippet}...`
  : 'none'}

Contextual Command Guidelines:
- If the user says "reply to this" or "forward this", use the Currently Viewing Email context. You do not need to provide the emailId to the tool if one is already selected.
- If the user says "summarize this", use the Currently Viewing Email's Body Snippet to generate a summary.`;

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
            .filter((part: any) => part.type === 'tool-invocation')
            .map((part: any) => `[Previously executed: ${part.toolName}]`)
            .join(' ');
            
          const content = `${toolCalls} ${text}`.trim() || msg.content || '';
          if (!content) return null;
          return { role: 'assistant', content };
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
      tools: {
        searchEmails: tool({
          description: 'Search for emails in the inbox and update the email list view.',
          inputSchema: z.object({ query: z.string() }),
        }),
        openEmail: tool({
          description: 'Navigate to and display a specific email thread.',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        composeEmail: tool({
          description: 'Open the compose modal pre-filled with the provided details.',
          inputSchema: z.object({ to: z.string(), subject: z.string(), body: z.string() }),
        }),
        replyToEmail: tool({
          description: 'Draft a reply to a specific email by opening the compose modal. Uses the currently open email if no emailId is provided.',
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
        markAsRead: tool({
          description: 'Toggle the read status of an email (mark as read).',
          inputSchema: z.object({ emailId: z.string() }),
        }),
        sendEmail: tool({
          description: 'Send the currently drafted email and close the compose modal.',
          inputSchema: z.object({}),
        }),
      },
    }).toUIMessageStream(),
  });
}
