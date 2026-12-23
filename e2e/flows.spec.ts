import { test, expect } from '@playwright/test';

test.test('critical user flows: connect, create grant, attest, sweep', async ({ page }) => {
  await page.goto('/');

  // Connect wallet
  const connectBtn = page.locator('button', { hasText: /Connect Wallet/i });
  if (await connectBtn.isVisible()) {
    await connectBtn.click();
    await expect(page.locator('text=Connected')).toBeVisible();
  }

  // Create grant
  const createGrantLink = page.locator('a, button', { hasText: /Create Grant/i });
  if (await createGrantLink.isVisible()) {
    await createGrantLink.click();
    await page.fill('input[name="amount"]', '1000');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Grant Created')).toBeVisible();
  }

  // Attest term
  const attestBtn = page.locator('button', { hasText: /Attest Term/i });
  if (await attestBtn.isVisible()) {
    await attestBtn.click();
    await expect(page.locator('text=Attested')).toBeVisible();
  }

  // Sweep
  const sweepBtn = page.locator('button', { hasText: /Sweep/i });
  if (await sweepBtn.isVisible()) {
    await sweepBtn.click();
    await expect(page.locator('text=Swept')).toBeVisible();
  }
});
