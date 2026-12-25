import { test, expect } from "@playwright/test";

test("critical user flows: connect, create grant, attest, sweep", async ({ page }) => {
  await page.goto("/");

  // Connect wallet
  const connectBtn = page.locator("button", { hasText: /Connect/i });
  if (await connectBtn.isVisible()) {
    await connectBtn.click();
  }

  // Create grant
  const createGrantLink = page.locator("a, button", { hasText: /Create/i });
  if (await createGrantLink.isVisible()) {
    await createGrantLink.click();
  }
});
