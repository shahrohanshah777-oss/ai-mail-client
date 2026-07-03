import { test as base } from '@playwright/test';

export const test = base.extend({
  page: async ({ page, context }, use) => {
    // Set a cookie to bypass the middleware
    await context.addCookies([{
      name: 'e2e-test',
      value: 'true',
      domain: 'localhost',
      path: '/'
    }]);

    // Intercept NextAuth session to return a mock logged-in user
    await page.route('**/api/auth/session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { name: 'Test User', email: 'test@example.com', image: '' },
          expires: '2099-01-01T00:00:00.000Z',
        }),
      });
    });
    await page.goto('/');
    
    await use(page);
  },
});

export { expect } from '@playwright/test';
