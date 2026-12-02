import { test, expect } from "@playwright/test";

// Helper to login
async function login(page: any) {
  await page.goto("/login");
  await page.fill('input[name="email"]', "admin@amr.com");
  await page.fill('input[name="password"]', "admin123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/dashboard|batch|home|billing|reconciliation/i, { timeout: 10000 });
}

test.describe("Batch Management", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("batch list page loads", async ({ page }) => {
    await page.goto("/batches");
    await page.waitForTimeout(1000);
    const content = await page.textContent("body");
    expect(content).toMatch(/batch|batch/i);
  });

  test("create batch button exists", async ({ page }) => {
    await page.goto("/batches");
    await page.waitForTimeout(1000);
    const createBtn = page.locator("text=/create|new/i").first();
    await expect(createBtn).toBeVisible({ timeout: 5000 });
  });

  test("batch detail page shows confirmation dialog on process", async ({ page }) => {
    // Navigate to batches list first
    await page.goto("/batches");
    await page.waitForTimeout(2000);

    // Try to find and click a batch link
    const batchLink = page.locator('a[href*="/batches/"]').first();
    if (await batchLink.isVisible().catch(() => false)) {
      await batchLink.click();
      await page.waitForTimeout(2000);

      // Look for the Process batch button
      const processBtn = page.locator("text=/process/i").first();
      if (await processBtn.isVisible().catch(() => false)) {
        await processBtn.click();
        await page.waitForTimeout(500);

        // Confirm dialog should appear
        const confirmDialog = page.locator("text=/are you sure/i").first();
        await expect(confirmDialog).toBeVisible({ timeout: 3000 });

        // Cancel button should close it
        const cancelBtn = page.locator("text=Cancel").first();
        if (await cancelBtn.isVisible()) {
          await cancelBtn.click();
          await page.waitForTimeout(500);
        }
      }
    }
  });
});
