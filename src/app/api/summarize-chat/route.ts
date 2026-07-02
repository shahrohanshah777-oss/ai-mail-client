import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

const ollama = createOpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama',
});

export async function POST(req: Request) {
  try {
    const { messages, currentSummary } = await req.json();

    if (!messages || messages.length === 0) {
      return new Response(JSON.stringify({ summary: currentSummary || '' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const prompt = `You are an AI assistant helping to maintain the long-term memory of an email client chat.
Your task is to update the current chat summary with the new messages provided.
The summary should be concise, objective, and capture the main context, ongoing tasks, and any important details (e.g. email addresses, names, current state of drafts).

Current Summary:
${currentSummary || 'None.'}

New Messages to incorporate into the summary:
${messages.map((m: any) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n')}

Provide ONLY the updated summary text. Do not include introductory phrases or conversational filler.`;

    const { text } = await generateText({
      model: ollama('minimax-m3:cloud'),
      prompt,
    });

    return new Response(JSON.stringify({ summary: text.trim() }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Failed to summarize chat:', error);
    return new Response(JSON.stringify({ error: 'Failed to summarize' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
