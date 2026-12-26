import { test, expect } from './fixtures';

test('open chat and send a message', async ({ page }) => {
  // Wait for initial load
  await expect(page.getByTestId('email-list')).toBeVisible();

  // Chat is open by default on desktop, verify chat input is visible

  // Verify chat input is visible
  const chatInput = page.getByTestId('chat-input');
  await expect(chatInput).toBeVisible();

  // Simulate the AI's reply so the test doesn't need Ollama
  const chunks = [
    { type: 'start' },
    { type: 'text-start', id: 't1' },
    { type: 'text-delta', id: 't1', delta: 'Hello from the assistant' },
    { type: 'text-end', id: 't1' },
    { type: 'finish' },
  ];
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'content-type': 'text/event-stream',
        'x-vercel-ai-ui-message-stream': 'v1',
      },
      body: chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n',
    }),
  );

  // Send a message
  await chatInput.fill('Hello AI');
  await page.getByTestId('chat-send').click();
  
  // Verify user message appears in chat
  await expect(page.getByTestId('chat-message-user').last()).toContainText('Hello AI');
  await expect(page.getByTestId('chat-message-assistant').last()).toContainText('Hello from the assistant');
});
