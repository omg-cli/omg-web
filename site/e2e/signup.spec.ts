import { expect, test } from '@playwright/test';
import { AUTH_FIELDS } from './helpers';

const externalBaseUrl = process.env['E2E_BASE_URL']?.trim();

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('deployed Svelte OAuth-only signup surface', () => {
  test.skip(externalBaseUrl === undefined, 'E2E_BASE_URL is required for bound authentication');
  test.beforeEach(async ({ page }) => {
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
  });

  test('renders the optional-first GitHub identity signup card', async ({ page }) => {
    const card = page.locator('.auth-card');
    await expect(card).toBeVisible();
    await expect(card.getByText('Optional account', { exact: true })).toBeVisible();
    await expect(card.getByRole('heading', { name: 'Create an OMG account' })).toBeVisible();
    await expect(card.locator('.cli-reassurance')).toContainText(
      'OMG CLI works without an account'
    );
    await expect(card.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible();
    await expect(card.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login/');
  });

  test('does not expose password registration controls', async ({ page }) => {
    await expect(page.getByLabel(AUTH_FIELDS.emailLabel)).toHaveCount(0);
    await expect(page.getByLabel(AUTH_FIELDS.passwordLabel, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Create Account' })).toHaveCount(0);
    await expect(page.getByText(/keeps your account passwordless/)).toBeVisible();
  });
});
