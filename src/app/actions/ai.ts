'use server';

import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

const ollama = createOpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama', // API key is ignored by Ollama
});

export interface EmailClassification {
  id: string;
  category: 'Primary' | 'Promotions' | 'Social' | 'Updates' | 'Forums' | 'Spam';
}

export async function classifyEmailsAction(
  emails: { id: string; subject: string; snippet: string; sender: string }[]
): Promise<EmailClassification[]> {
  if (!emails || emails.length === 0) return [];

  console.log('[AI Action] Classifying emails count:', emails.length);
  console.log('[AI Action] Key present:', !!process.env.GOOGLE_GENERATIVE_AI_API_KEY);

  try {
    const { text } = await generateText({
      model: ollama('minimax-m3:cloud'),
      prompt: `You are an AI that classifies emails. Output ONLY valid JSON containing an array of objects. Do NOT wrap it in markdown block quotes. Do NOT add any extra text.

      Categories: Primary, Promotions, Social, Updates, Forums, Spam.
      
      Emails to classify:
      ${JSON.stringify(emails, null, 2)}
      
      Format your response EXACTLY like this:
      {
        "classifications": [
          { "id": "email_id_here", "category": "Primary" }
        ]
      }`,
    });

    let jsonStr = text.trim();
    if (jsonStr.startsWith('\`\`\`json')) {
      jsonStr = jsonStr.replace(/^\`\`\`json\n?/, '').replace(/\n?\`\`\`$/, '');
    } else if (jsonStr.startsWith('\`\`\`')) {
      jsonStr = jsonStr.replace(/^\`\`\`\n?/, '').replace(/\n?\`\`\`$/, '');
    }

    const object = JSON.parse(jsonStr);

    console.log('[AI Action] Classification succeeded:', object.classifications);
    return object.classifications || [];
  } catch (error) {
    console.error('[AI Action] Failed to classify emails:', error);
    return [];
  }
}
