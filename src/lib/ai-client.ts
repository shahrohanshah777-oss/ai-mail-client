import type { classifyEmails, generateQuickReplies, summarizeEmail } from './ai-tasks';

/** Run an AI task on the server. See src/app/api/ai/route.ts. */
async function runTask<T>(task: string, input: unknown): Promise<T> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task, input }),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status})`);
  return (await res.json()).result;
}

export const requestClassification: typeof classifyEmails = (emails) => runTask('classify', emails);
export const requestSummary: typeof summarizeEmail = (email) => runTask('summarize', email);
export const requestQuickReplies: typeof generateQuickReplies = (email) =>
  runTask('quick-replies', email);
