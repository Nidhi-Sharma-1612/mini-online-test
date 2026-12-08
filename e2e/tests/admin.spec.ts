import { expect, test } from '@playwright/test';
import { logInAsDemoAdmin, signUpStudent } from './helpers.js';

test('a student cannot reach admin pages or admin APIs', async ({ page }) => {
  await signUpStudent(page);
  await expect(page.getByRole('link', { name: 'Questions' })).toHaveCount(0);

  await page.goto('/admin/questions');
  await expect(page).toHaveURL('/');

  const res = await page.request.get('/api/admin/questions');
  expect(res.status()).toBe(403);
  expect(await res.text()).not.toContain('correctIndex');
});

test('an admin adds, edits and deletes a question', async ({ page }) => {
  const text = `E2E question ${Date.now()}?`;
  await logInAsDemoAdmin(page);
  await page.getByRole('link', { name: 'Manage questions' }).click();

  // Add
  await page.getByRole('link', { name: '+ Add question' }).click();
  await page.getByLabel('Question', { exact: true }).fill(text);
  for (const [i, letter] of ['A', 'B', 'C', 'D'].entries()) {
    await page.getByLabel(`Option ${letter}`, { exact: true }).fill(`Answer ${i + 1}`);
  }
  await page.getByText('C', { exact: true }).click(); // tap the "C" badge to mark it correct
  await expect(page.getByLabel('Option C is correct')).toBeChecked();
  await page.getByRole('button', { name: 'Add question' }).click();
  await expect(page.getByText('Question added.')).toBeVisible();

  // It's listed with C marked correct.
  await page.getByLabel('Search questions').fill(text);
  const item = page.getByRole('listitem').filter({ hasText: text });
  await expect(item).toHaveCount(1);
  await expect(item.locator('.admin-option--correct')).toContainText('Answer 3');

  // Edit
  await item.getByRole('link', { name: `Edit: ${text}` }).click();
  await expect(page.getByLabel('Question', { exact: true })).toHaveValue(text);
  await page.getByLabel('Question', { exact: true }).fill(`${text} (edited)`);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Question updated.')).toBeVisible();

  // Delete
  await page.getByLabel('Search questions').fill(`${text} (edited)`);
  await page.getByRole('button', { name: `Delete: ${text} (edited)` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Question deleted.')).toBeVisible();
  await page.getByLabel('Search questions').fill(text);
  await expect(page.getByText(/No questions match/)).toBeVisible();
});
