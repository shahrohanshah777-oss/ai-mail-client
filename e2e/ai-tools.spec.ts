import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

/** Replace the model's response with a single tool call. */
async function mockToolCall(page: Page, toolName: string, input: Record<string, string>) {
  const chunks = [
    { type: 'start' },
    { type: 'start-step' },
    { type: 'tool-input-available', toolCallId: 'call-1', toolName, input },
    { type: 'finish-step' },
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
}

async function ask(page: Page, text: string) {
  await page.getByTestId('chat-input').fill(text);
  await page.getByTestId('chat-send').click();
}

/** Match a Server Action call whose arguments include the given text. */
const actionWith = (page: Page, text: string) =>
  page.waitForRequest(
    (r) => r.method() === 'POST' && !!r.headers()['next-action'] && !!r.postData()?.includes(text),
  );

test('assistant archives an email', async ({ page }) => {
  await expect(page.getByTestId('email-item-2')).toBeVisible();
  await mockToolCall(page, 'archiveEmail', { emailId: '2' });

  const action = actionWith(page, '["2"]');
  await ask(page, 'Archive the email from David');
  await action;

  await expect(page.getByText('Archived email')).toBeVisible();
  await expect(page.getByTestId('email-item-2')).toHaveCount(0);
  await expect(page.getByTestId('email-item-1')).toBeVisible();
});

test('assistant shows an error when archiving fails', async ({ page }) => {
  await expect(page.getByTestId('email-item-2')).toBeVisible();
  await mockToolCall(page, 'archiveEmail', { emailId: '2' });
  await page.route('**/', (route) =>
    route.request().postData() === '["2"]' ? route.abort() : route.continue(),
  );

  await ask(page, 'Archive the email from David');

  await expect(page.getByText('Error executing tool')).toBeVisible();
  await expect(page.getByText('Archived email')).toHaveCount(0);
  await expect(page.getByTestId('email-item-2')).toBeVisible();
});

test('assistant marks an email as read', async ({ page }) => {
  await expect(page.getByTestId('email-item-2')).toBeVisible();
  const unreadDot = page.getByTestId('email-item-2').locator('.h-2.w-2');
  await expect(unreadDot).toBeVisible();
  await mockToolCall(page, 'markAsRead', { emailId: '2' });

  const action = actionWith(page, '["2"]');
  await ask(page, 'Mark the email from David as read');
  await action;

  await expect(page.getByText('Marked as read')).toBeVisible();
  await expect(unreadDot).toHaveCount(0);
});

test('assistant reply is sent in the original thread', async ({ page }) => {
  await expect(page.getByTestId('email-item-2')).toBeVisible();
  await mockToolCall(page, 'replyToEmail', { emailId: '2', body: 'Option B looks great' });
  await ask(page, 'Reply to David saying option B looks great');

  await page.getByTestId('chat-message-assistant').getByRole('button', { name: 'Send', exact: true }).click();
  const action = actionWith(page, 'Option B looks great');
  await page.getByRole('button', { name: 'Confirm Send' }).click();

  const body = (await action).postData();
  expect(body).toContain('thread-2');
  expect(body).toContain('<mock-2@example.com>');
  await expect(page.getByText('Email sent successfully!')).toBeVisible();
});

test('email actions still work while the AI is busy', async ({ page }) => {
  // Never answer background AI requests, as if the model were very slow
  await page.route('**/api/ai', () => {});
  const aiRequest = page.waitForRequest('**/api/ai');
  await page.reload();
  await aiRequest;

  await page.getByTestId('email-item-4').click();
  await expect(page.getByTestId('thread-subject')).toContainText('Coffee chat');

  await page.getByTestId('compose-button').click();
  await page.getByTestId('compose-to').fill('test@example.com');
  await page.getByTestId('compose-send').click();
  await expect(page.getByText('Email sent successfully!')).toBeVisible();
});
