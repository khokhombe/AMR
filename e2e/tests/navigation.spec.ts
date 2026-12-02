import { test, expect } from "@playwright/test";

async function login(page: any) {
  await page.goto("/login");
  await page.fill('input[name="email"]', "admin@amr.com");
  await page.fill('input[name="password"]', "admin123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/dashboard|batch|home|billing|reconciliation/i, { timeout: 10000 });
}

test.describe("Navigation", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("sidebar shows main navigation items", async ({ page }) => {
    const navItems = ["Dashboard", "Batches"];
    for (const item of navItems) {
      const link = page.locator(`text=${item}`).first();
      await expect(link).toBeVisible({ timeout: 5000 });
    }
  });

  test("navigate to billing page via URL", async ({ page }) => {
    await page.goto("/billing");
    await page.waitForTimeout(2000);
    expect(page.url()).toContain("billing");
    const content = await page.textContent("body");
    expect(content).toMatch(/plan|subscription|billing/i);
  });

  test("navigate to analytics page via URL", async ({ page }) => {
    await page.goto("/analytics");
    await page.waitForTimeout(2000);
    expect(page.url()).toContain("analytics");
  });

  test("navigate to reconciliation page via URL", async ({ page }) => {
    await page.goto("/reconciliation");
    await page.waitForTimeout(2000);
    expect(page.url()).toContain("reconciliation");
  });

  test("settings page loads via URL", async ({ page }) => {
    await page.goto("/settings");
    await page.waitForTimeout(2000);
    expect(page.url()).toContain("settings");
  });
});
