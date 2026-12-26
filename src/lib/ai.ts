import { createOpenAI } from '@ai-sdk/openai';

/** Turn off the model's "thinking" step, which is slow on computers without a GPU. */
const fetchWithoutThinking: typeof fetch = (input, init) => {
  if (typeof init?.body !== 'string') return fetch(input, init);
  const body = { ...JSON.parse(init.body), reasoning: { effort: 'none' } };
  return fetch(input, { ...init, body: JSON.stringify(body) });
};

const ollama = createOpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama', // API key is ignored by Ollama
  fetch: fetchWithoutThinking,
});

/** The model behind every AI feature. Override it with OLLAMA_MODEL in .env.local. */
export const aiModel = ollama(process.env.OLLAMA_MODEL || 'lfm3:1.7b');
