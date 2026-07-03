import { test, expect } from './fixtures';

test('navigate between folders and read emails', async ({ page }) => {
  // Wait for the email list to be populated (at least one item)
  await expect(page.getByTestId(/email-item-/).first()).toBeVisible({ timeout: 10000 });
  
  const firstEmail = page.getByTestId(/email-item-/).first();
  await expect(firstEmail).toBeVisible();
  
  // On desktop, the first email is auto-selected, but let's click it explicitly to be sure
  await firstEmail.click();

  // Verify thread view appears
  await expect(page.getByTestId('thread-subject')).toBeVisible();
  
  // Switch to Drafts folder
  await page.getByTestId('folder-drafts').click();
  
  // The header should say "Drafts"
  await expect(page.getByRole('heading', { name: 'Drafts' })).toBeVisible();
});
