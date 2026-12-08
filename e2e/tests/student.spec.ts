import { devices } from '@playwright/test';
import {
  expect,
  test,
  chooseOption,
  recordApiResponses,
  signUpStudent,
  timerSeconds,
  waitForSaved,
} from './helpers.js';

test('a student takes a test end to end', async ({ page }) => {
  const api = recordApiResponses(page);
  await signUpStudent(page);

  // Start: 10 questions, 10 minutes.
  await page.getByRole('button', { name: 'Start test' }).click();
  await expect(page.getByText('Question 1 of 10')).toBeVisible();
  expect(await timerSeconds(page)).toBeGreaterThan(590);

  // Answer question 1, move to question 3 and answer it.
  await chooseOption(page, 1);
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(page.getByText('Question 3 of 10')).toBeVisible();
  await chooseOption(page, 3);
  await waitForSaved(page);
  await expect(page.getByRole('button', { name: 'Question 1, answered' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Question 2, not answered' })).toBeVisible();

  // Refresh: same question, answers kept, timer NOT reset.
  const before = await timerSeconds(page);
  await page.reload();
  await expect(page.getByText('Question 3 of 10')).toBeVisible();
  await expect(page.getByRole('radio').nth(3)).toBeChecked();
  await expect(page.getByRole('button', { name: 'Question 1, answered' })).toBeVisible();
  const after = await timerSeconds(page);
  expect(after).toBeLessThanOrEqual(before);
  expect(after).toBeGreaterThan(before - 10);

  // Nothing sent to the browser so far reveals a correct answer.
  for (const { url, body } of api) {
    expect(body, `answer leaked in ${url}`).not.toMatch(/correctIndex|isCorrect/);
  }
  await expect(page.getByText(/correct answer/i)).toHaveCount(0);

  // Submit with confirmation.
  await page.getByRole('complementary').getByRole('button', { name: 'Submit test' }).click();
  const dialog = page.getByRole('dialog', { name: 'Submit your test?' });
  await expect(dialog.getByText('8 unanswered questions will be marked wrong.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Submit test' }).click();

  // Result: score, right/wrong/unanswered, and the correct answer for every question.
  await expect(page).toHaveURL(/\/results\/[a-f\d]{24}$/);
  await expect(page.getByRole('heading', { name: 'Your result' })).toBeVisible();
  await expect(page.locator('dt', { hasText: 'Unanswered' }).locator('+ dd')).toHaveText('8');
  await expect(page.getByText('✓ Correct answer')).toHaveCount(10);
  const attemptId = page.url().split('/').pop()!;

  // A second submit is rejected by the server, even if sent directly.
  const again = await page.request.post(`/api/attempts/${attemptId}/submit`, { data: {} });
  expect(again.status()).toBe(409);
  expect((await again.json()).error.code).toBe('ALREADY_SUBMITTED');

  // Going back to the test page doesn't reopen the finished test.
  await page.goto('/test');
  await expect(page.getByRole('button', { name: 'Start test' })).toBeVisible();

  // History lists the attempt with its score.
  await page.getByRole('link', { name: 'History' }).click();
  const attempts = page.getByRole('list', { name: /Past attempts/ }).getByRole('link');
  await expect(attempts).toHaveCount(1);
  await expect(attempts.first()).toContainText(/Score \d+\/10/);
  await attempts.first().click();
  await expect(page).toHaveURL(`/results/${attemptId}`);
});

test('closing and reopening the browser resumes the same test and time', async ({
  page,
  context,
  browser,
}) => {
  await signUpStudent(page);
  await page.getByRole('button', { name: 'Start test' }).click();
  await chooseOption(page, 2);
  await waitForSaved(page);
  const before = await timerSeconds(page);

  // "Close the browser": keep only the cookies, throw everything else away.
  const storageState = await context.storageState();
  await context.close();

  const reopened = await browser.newContext({ ...devices['Pixel 7'], storageState });
  const page2 = await reopened.newPage();
  await page2.goto('/');
  await expect(page2.getByText('You have a test in progress')).toBeVisible();
  await page2.getByRole('link', { name: 'Resume test' }).click();

  await expect(page2.getByRole('radio').nth(2)).toBeChecked();
  const after = await timerSeconds(page2);
  expect(after).toBeLessThanOrEqual(before);
  expect(after).toBeGreaterThan(before - 15);
  await reopened.close();
});

test('the test is submitted automatically when time runs out', async ({ page }) => {
  // Control the browser's clock so we don't wait 10 real minutes.
  await page.clock.install();
  await signUpStudent(page);
  await page.getByRole('button', { name: 'Start test' }).click();
  await chooseOption(page, 0);
  await waitForSaved(page);

  await page.clock.fastForward('10:05');

  await expect(page).toHaveURL(/\/results\/[a-f\d]{24}$/);
  await expect(page.getByRole('heading', { name: 'Your result' })).toBeVisible();
  await expect(page.locator('dt', { hasText: 'Unanswered' }).locator('+ dd')).toHaveText('9');
});
