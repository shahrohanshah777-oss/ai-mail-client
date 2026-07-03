import { test, expect } from './fixtures';

test('open chat and send a message', async ({ page }) => {
  // Wait for initial load
  await expect(page.getByTestId('email-list')).toBeVisible();

  // Chat is open by default on desktop, verify chat input is visible

  // Verify chat input is visible
  const chatInput = page.getByTestId('chat-input');
  await expect(chatInput).toBeVisible();

  // Send a message
  await chatInput.fill('Hello AI');
  await page.getByTestId('chat-send').click();
  
  // Verify user message appears in chat
  await expect(page.getByTestId('chat-message-user').last()).toContainText('Hello AI');
});
