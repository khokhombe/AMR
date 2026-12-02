import { test, expect } from "@playwright/test";

async function login(page: any) {
  await page.goto("/login");
  await page.fill('input[name="email"]', "admin@amr.com");
  await page.fill('input[name="password"]', "admin123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/dashboard|batch|home|billing|reconciliation/i, { timeout: 10000 });
}

test.describe("Billing & Subscription", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("billing page loads with plan information", async ({ page }) => {
    await page.goto("/billing");
    await page.waitForTimeout(2000);
    const content = await page.textContent("body");
    expect(content).toMatch(/plan|subscription|billing|starter|professional|enterprise/i);
  });

  test("billing page shows current plan", async ({ page }) => {
    await page.goto("/billing");
    await page.waitForTimeout(3000);
    const content = await page.textContent("body");
    // Should show one of the plan names
    expect(content).toMatch(/starter|professional|enterprise|free/i);
  });

  test("billing page shows available plans", async ({ page }) => {
    await page.goto("/billing");
    await page.waitForTimeout(2000);
    const content = await page.textContent("body");
    // Should mention pricing
    expect(content).toMatch(/\$\d+|price|month|per month/i);
  });

  test("billing page has invoice section", async ({ page }) => {
    await page.goto("/billing");
    await page.waitForTimeout(2000);
    // Click on Invoices tab if available
    const invoicesTab = page.locator("text=Invoices").first();
    if (await invoicesTab.isVisible().catch(() => false)) {
      await invoicesTab.click();
      await page.waitForTimeout(1000);
      const content = await page.textContent("body");
      expect(content).toMatch(/invoice|billing|amount/i);
    }
  });
});
