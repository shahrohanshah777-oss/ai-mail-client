import { test, expect } from './fixtures';

test('search emails', async ({ page }) => {
  // Wait for the email list to be populated
  await expect(page.getByTestId(/email-item-/).first()).toBeVisible({ timeout: 10000 });

  const searchInput = page.getByTestId('search-input');
  await expect(searchInput).toBeVisible();
  
  // Fill search query
  await searchInput.fill('Roadmap');
  
  // Wait for the debounced search to trigger and re-render
  await page.waitForTimeout(500); 
  
  // Verify that the list filters to show the roadmap email
  const firstEmail = page.getByTestId(/email-item-/).first();
  await expect(firstEmail).toContainText('Roadmap');
});
