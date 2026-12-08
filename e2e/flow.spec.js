import { expect, test } from '@playwright/test';

test('admin creates a form, a student answers via chat, admin sees the response', async ({ page, browser }) => {
  const email = `admin${Date.now()}@example.com`;

  // Landing → register
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /feedback forms people/i })).toBeVisible();
  await page.getByRole('link', { name: 'Get started' }).click();
  await page.getByLabel('Name').fill('Test Admin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  // Create a form from plain text
  await page.getByRole('link', { name: 'Create your first form' }).click();
  await page.getByLabel('Form title').fill('E2E lecture feedback');
  await page.getByLabel('What do you want to collect?').fill('Ask their name\nRate the lecture from 1 to 5\nWhat could be improved (optional)');
  await page.getByRole('button', { name: 'Generate questions' }).click();
  await expect(page.getByLabel('Question 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Answer type for question 2')).toHaveValue('rating');
  await page.getByRole('button', { name: 'Save & get link' }).click();

  const url = await page.getByTestId('public-url').textContent();
  expect(url).toMatch(/\/f\/[a-z0-9]{10}$/);
  await expect(page.getByTitle(/QR code/)).toBeVisible();

  // Student chats on a phone-sized screen
  const student = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await student.goto(url);
  const input = student.getByLabel('Your message');
  await expect(student.getByText(/Ask their name|name/i).first()).toBeVisible();
  const typing = student.getByLabel('Assistant is typing');
  for (const answer of ['Priya', '7', '4', 'More examples please']) {
    await expect(typing).toHaveCount(0); // wait for the bot's reply before answering
    await input.fill(answer);
    await input.press('Enter');
    await expect(student.getByText(answer, { exact: true })).toBeVisible();
  }
  await expect(student.getByText(/your feedback was submitted/i)).toBeVisible();

  // Refresh keeps the finished state
  await student.reload();
  await expect(student.getByText(/your feedback was submitted/i)).toBeVisible();

  // Admin sees the response
  await page.getByRole('link', { name: 'View responses' }).click();
  await expect(page.getByRole('cell', { name: 'Priya' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '4', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'More examples please' })).toBeVisible();

  await page.getByRole('tab', { name: 'Transcripts' }).click();
  await expect(page.getByText('More examples please')).toBeVisible();

  const csv = await page.request.get(page.url().replace(/\/dashboard\/forms\/(\w+).*/, '/api/forms/$1/export.csv'));
  expect(await csv.text()).toContain('Priya,4,More examples please');

  // Close the form: link stops accepting responses
  await page.getByRole('link', { name: 'Dashboard' }).first().click();
  await page.getByText('Open', { exact: true }).click();
  await expect(page.getByText('Closed', { exact: true })).toBeVisible();
  const fresh = await browser.newPage();
  await fresh.goto(url);
  await expect(fresh.getByText(/no longer accepting responses/i)).toBeVisible();
});

test('dashboard requires login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
});
