import { test, expect } from './fixtures';

test('compose and send a new email', async ({ page }) => {
  await page.getByTestId('compose-button').click();
  
  const toInput = page.getByTestId('compose-to');
  const subjectInput = page.getByTestId('compose-subject');
  const bodyInput = page.getByTestId('compose-body');
  
  await expect(toInput).toBeVisible();
  await toInput.fill('test@example.com');
  await subjectInput.fill('E2E Test Subject');
  await bodyInput.fill('This is a test body.');
  
  await page.getByTestId('compose-send').click();
  
  // Verify success toast (sonner toast is rendered in DOM)
  await expect(page.getByText('Email sent successfully!')).toBeVisible();
});
