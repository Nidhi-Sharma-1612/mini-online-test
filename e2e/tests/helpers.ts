import { type Page, test as base, expect } from '@playwright/test';

/**
 * Every test fails if the browser logs a console error or throws an uncaught
 * exception (including Content Security Policy violations). Reviewers will
 * have DevTools open, so the console must stay clean.
 */
export const test = base.extend<{ consoleGuard: void }>({
  consoleGuard: [
    async ({ context }, use) => {
      const problems: string[] = [];
      const watch = (page: Page) => {
        page.on('console', (msg) => {
          if (msg.type() === 'error') problems.push(`console.error: ${msg.text()}`);
        });
        page.on('pageerror', (err) => problems.push(`uncaught: ${err.message}`));
      };
      context.pages().forEach(watch);
      context.on('page', watch);
      await use();
      expect(problems, 'browser console must stay clean').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const PASSWORD = 'Password123';

/** Signs up a brand-new student through the UI so every test is isolated. */
export async function signUpStudent(page: Page): Promise<string> {
  const email = `student-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@e2e.test`;
  await page.goto('/signup');
  await page.getByLabel('Name').fill('E2E Student');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('heading', { name: /Hi, E2E/ })).toBeVisible();
  return email;
}

export async function logInAsDemoAdmin(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo admin' }).click();
  await page.getByRole('button', { name: 'Log in' }).click();
  // Admins land straight on the question bank.
  await expect(page).toHaveURL('/admin/questions');
  await expect(page.getByRole('heading', { name: 'Manage questions' })).toBeVisible();
}

/** Taps answer option `index` (0 = A) like a user and waits for it to be selected. */
export async function chooseOption(page: Page, index: number) {
  await page.locator('.option').nth(index).click();
  await expect(page.getByRole('radio').nth(index)).toBeChecked();
}

export async function waitForSaved(page: Page) {
  await expect(page.getByText('All answers saved')).toBeVisible();
}

/** Seconds shown on the countdown, e.g. "09:41" -> 581. */
export async function timerSeconds(page: Page): Promise<number> {
  const text = (await page.getByRole('timer').textContent()) ?? '';
  const [m, s] = text.split(':').map(Number);
  return m! * 60 + s!;
}

/** Records the body of every API response the page receives. */
export function recordApiResponses(page: Page) {
  const bodies: { url: string; body: string }[] = [];
  page.on('response', async (res) => {
    if (!res.url().includes('/api/')) return;
    try {
      bodies.push({ url: res.url(), body: await res.text() });
    } catch {
      // body unavailable (e.g. 204 or navigation); nothing to check
    }
  });
  return bodies;
}
