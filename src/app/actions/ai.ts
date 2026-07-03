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

export async function summarizeEmailAction(email: {
  subject: string;
  sender: string;
  body: string;
}): Promise<string> {
  if (process.env.E2E_TEST === 'true') {
    return '• This is a mocked summary of the email for E2E testing.\n• Action required: review the mock test.';
  }

  try {
    // Strip HTML tags to get plain text
    const plainBody = email.body
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();

    const { text } = await generateText({
      model: ollama('minimax-m3:cloud'),
      prompt: `You are a concise email summarizer. Summarize the following email in 2-4 bullet points. Be brief and focus on the key information, action items, and deadlines. Do NOT use markdown code blocks. Use plain bullet points with "•".

From: ${email.sender}
Subject: ${email.subject}

Body:
${plainBody.substring(0, 3000)}

Summary:`,
    });

    // Strip any <mm:think> tags the model might produce
    let summary = text.trim();
    summary = summary.replace(/<mm:think>[\s\S]*?(<\/mm:think>|$)/g, '').trim();

    return summary || 'Could not generate a summary for this email.';
  } catch (error) {
    console.error('[AI Action] Failed to summarize email:', error);
    return 'Failed to generate summary. Please try again.';
  }
}

export async function generateQuickRepliesAction(email: {
  subject: string;
  sender: string;
  body: string;
}): Promise<string[]> {
  if (process.env.E2E_TEST === 'true') {
    return ["Mock reply 1", "Mock reply 2", "Mock reply 3"];
  }

  try {
    const plainBody = email.body
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const { text } = await generateText({
      model: ollama('minimax-m3:cloud'),
      prompt: `You are an AI assistant that suggests quick replies for emails. Generate 3 short, contextually appropriate quick reply suggestions for the following email.
Keep each reply under a sentence or two. They should be natural, varied (e.g. one positive, one neutral/negative, one asking for clarification), and ready to send.
Output ONLY valid JSON containing an array of strings. Do NOT wrap it in markdown block quotes.

From: ${email.sender}
Subject: ${email.subject}
Body:
${plainBody.substring(0, 3000)}

Format your response EXACTLY like this:
{
  "replies": [
    "Sounds great, thanks!",
    "I'm not available then, can we reschedule?",
    "Could you provide more details?"
  ]
}`,
    });

    let jsonStr = text.trim();
    jsonStr = jsonStr.replace(/<mm:think>[\s\S]*?(<\/mm:think>|$)/g, '').trim();
    if (jsonStr.startsWith('\`\`\`json')) {
      jsonStr = jsonStr.replace(/^\`\`\`json\n?/, '').replace(/\n?\`\`\`$/, '');
    } else if (jsonStr.startsWith('\`\`\`')) {
      jsonStr = jsonStr.replace(/^\`\`\`\n?/, '').replace(/\n?\`\`\`$/, '');
    }

    const object = JSON.parse(jsonStr);
    return object.replies || [];
  } catch (error) {
    console.error('[AI Action] Failed to generate quick replies:', error);
    return [];
  }
}
