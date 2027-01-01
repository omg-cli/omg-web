import { expect, type Page } from '@playwright/test';

export const AUTH_FIELDS = {
  emailLabel: 'Email address',
  passwordLabel: 'Password',
  legacyDisclosureLabel: 'Sign in with email & password',
  signInButton: 'Sign in with email',
} as const;

export const DASHBOARD_URL_PATTERN = /\/dashboard\/?$/;
export const DASHBOARD_HEADING = 'Account overview.';

/** Navigate to a SvelteKit page and wait until client hydration completes. */
export async function gotoHydrated(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForSelector('html[data-hydrated="true"]');
}

/** Drive the Svelte login surface and require the protected account page to render. */
export async function performUiLogin(page: Page, email: string, password: string): Promise<void> {
  await gotoHydrated(page, '/login/');
  const legacyDisclosure = page.locator('.legacy-disclosure');
  if ((await legacyDisclosure.getAttribute('open')) === null) {
    await legacyDisclosure.locator('summary').click();
  }
  await page.getByLabel(AUTH_FIELDS.emailLabel).fill(email);
  await page.getByLabel(AUTH_FIELDS.passwordLabel).fill(password);
  await page.getByRole('button', { name: AUTH_FIELDS.signInButton }).click();
  await expect(page).toHaveURL(DASHBOARD_URL_PATTERN);
  await expect(page.getByRole('heading', { name: DASHBOARD_HEADING })).toBeVisible();
}
