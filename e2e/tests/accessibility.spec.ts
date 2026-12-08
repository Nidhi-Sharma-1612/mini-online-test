import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { chooseOption, expect, signUpStudent, test, waitForSaved } from './helpers.js';

// Audit the final state of each page, not a half-faded frame of an entrance animation
// (axe would measure contrast mid-fade). This also covers the reduced-motion styles.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** Fails on any WCAG 2.2 A/AA violation that axe-core can detect on the page. */
async function expectNoA11yViolations(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const summary = violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
  expect(summary, `accessibility violations on ${name}`).toEqual([]);
}

test('key pages have no detectable accessibility violations', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Log in' }).click(); // show validation errors too
  await expect(page.getByText('Password is required')).toBeVisible();
  await expectNoA11yViolations(page, 'login (with errors)');

  await signUpStudent(page);
  await expectNoA11yViolations(page, 'dashboard');

  await page.getByRole('button', { name: 'Start test' }).click();
  await chooseOption(page, 1);
  await waitForSaved(page);
  await expectNoA11yViolations(page, 'test page');

  await page.getByRole('complementary').getByRole('button', { name: 'Submit test' }).click();
  await expectNoA11yViolations(page, 'submit dialog');
  await page.getByRole('dialog').getByRole('button', { name: 'Submit test' }).click();

  await expect(page.getByRole('heading', { name: 'Your result' })).toBeVisible();
  await expectNoA11yViolations(page, 'result page');
});
