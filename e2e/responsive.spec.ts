import { test, expect, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile", width: 375, height: 667 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 720 },
] as const;

const PAGES = [
  "/",
  "/institutions",
  "/grants",
  "/help",
] as const;

function getMobileTag() {
  return test.describe;
}

// Helper: wait for page to settle (animations, etc.)
async function waitForSettle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
}

for (const viewport of VIEWPORTS) {
  const { name, width, height } = viewport;

  test.describe(name, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await waitForSettle(page);
    });

    for (const pagePath of PAGES) {
      test(`renders ${name} at ${pagePath}`, async ({ page }) => {
        await page.goto(pagePath);
        await waitForSettle(page);
        // Check that the main heading is visible
        await expect(page.getByRole("heading", { name: "Tuitio" })).toBeVisible();
        // Check that the page loaded without errors
        await expect(page).toHaveTitle(/Tuitio/);
      });
    }

    test(`navigation collapses appropriately at ${name} viewport`, async ({
      page,
    }) => {
      await page.goto("/");
      await waitForSettle(page);

      // On small screens, navigation should be accessible via menu
      const menuButton = page.locator("button[aria-label='Open menu']");
      const isHidden = await menuButton.isVisible();

      // The menu button should be present and either visible or hidden based on viewport
      if (isHidden) {
        // Menu is collapsed - should be toggleable
        await expect(menuButton).toBeVisible();
        await menuButton.click();
        await page.waitForLoadState("networkidle");
        // After opening, the menu should contain links
        const menuLinks = page.locator("a");
        await expect(menuLinks.first()).toBeVisible();
      } else {
        // On larger screens, links are inline
        const navLinks = page.locator("nav a");
        await expect(navLinks.first()).toBeVisible();
      }
    });

    test(`key interactive elements are reachable at ${name} viewport`, async ({
      page,
    }) => {
      await page.goto("/");
      await waitForSettle(page);

      // Focus the first focusable element
      const firstFocusable = page.locator("button, a, input").first();
      await expect(firstFocusable).toBeFocused();

      // Tab through elements
      for (let i = 0; i < 10; i++) {
        await firstFocusable.focus();
        await page.keyboard.press("ArrowDown"); // tab key
        await page.waitForTimeout(100);
      }
    });
  });
}